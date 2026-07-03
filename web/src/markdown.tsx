import CodeMirror, {EditorView} from '@uiw/react-codemirror';
import {markdown as markdownExt, markdownLanguage } from '@codemirror/lang-markdown';
import {androidstudioInit} from '@uiw/codemirror-theme-androidstudio';
import {Store, useStore} from './flux';
import {store, storeToggleMode} from './store';
import {serverQueueUpload, serverUpload, serverUploadBinary} from './server';
import {toastGetFilename} from './toasts';
import {initMarkdownLib, markedParse} from './markdownLib';

interface MyStore { 
   html: string, 
   text: string, 
   footer: string, 
   rendered: boolean, 
   imageFull: string|null, 
   renderOnThemeChange: boolean,
   initialized: boolean
};

const myStore = new Store<MyStore>("markdown", {
   html: "",
   text: "",
   footer: "",
   rendered: false,
   imageFull: null,
   renderOnThemeChange: false,
   initialized: false
});

store.addListener(() => {
   if ((store.data.mode == "markdown" || store.data.mode == "markdown-edit") && !myStore.data.initialized) {
      myStore.set("initialized", true);
      markdownInit();
   }
});

function markdownInit() {
   store.addListener((prevData) => {
      let doRender = false;
      if ((store.data.rawText != prevData.rawText && store.data.rawText != store.data.uploadLastText) || store.data.rawFooterText != prevData.rawFooterText) {
         // data changed
         myStore.update(x => {
            x.text = store.data.rawText;
            x.footer = store.data.rawFooterText;
         });
         doRender = true;
      }
      if (prevData.mode == "markdown-edit" && store.data.mode == "markdown") {
         // exit editing mode
         doRender = true;
      }
      if (prevData.theme != store.data.theme && myStore.data.renderOnThemeChange) {
         doRender = true;
      }
      if (doRender && store.data.mode == "markdown")
         render();
   });
   document.body.addEventListener('click', function (evt) {
      const t = evt.target as any;
      if (t?.className === 'zoom' && t?.nodeName === 'IMG') {
         myStore.update(x => x.imageFull = x.imageFull ? "" : t.src);
      }
   }, false);
   initMarkdownLib();
}

function render() {
   const {text, footer} = myStore.data;
   myStore.update(x => x.rendered = false);
   markedParse(text, store.data.theme == "dark", footer).then(obj => {
      myStore.update(x => {
         x.html = obj.html;
         x.rendered = true;
         x.renderOnThemeChange = obj.renderOnThemeChange;
      });
   });
}

export function MarkdownView() {
   const {title, isCommand} = useStore(store);
   const {imageFull, rendered, html} = useStore(myStore);
   return (
      <div className="main markdown-display">
         {!isCommand && <div className="main-title" onClick={storeToggleMode}>{title}</div>}
         {imageFull && <div style={{height:"calc( 100% - 100px )"}}><img src={imageFull} className="zoom" style={{maxWidth: "100%", maxHeight: "100%", cursor: "pointer"}}/></div>}
         {!imageFull && rendered && <div className="markdown-body" dangerouslySetInnerHTML={{__html: html}}></div>}
      </div>
   );
}

const eventHandlersExt = EditorView.domEventHandlers({
	paste(event, view) {
      const items = event.clipboardData?.items;
      if (items) {
         for (const it of items) { 
            if (it.kind == "file" && it.type.startsWith("image")) {
               event.preventDefault();
               const file = it.getAsFile();
               file?.arrayBuffer().then(arrayBuffer => {
                  toastGetFilename(file.name).then(filename => {
                     serverUploadBinary(arrayBuffer, filename);
                     view.dispatch(view.state.replaceSelection(`<img src="${filename}">`));
                  })
               }).catch(null);
            }
         }
      }
	},
   drop(event, view) {
      const items = event.dataTransfer?.items;
      if (items) {
         for (const it of items) { 
            if (it.kind == "file" && it.type.startsWith("image")) {
               event.preventDefault();
               const file = it.getAsFile();
               file?.arrayBuffer().then(arrayBuffer => {
                  serverUploadBinary(arrayBuffer, file.name);
                  const pos = view.posAtCoords({x: event.clientX, y: event.clientY});
                  view.dispatch({changes: { from: pos||0, insert: `<img src="${file.name}">` }});
               })
            }
         }
      }
   },
});

const CodemirrorTheme = androidstudioInit({
   settings: {
      background: "#19130b",
      gutterBackground: "#20180e",
      fontFamily: "IBM Plex Mono",
      fontSize: "14px"
   }
});

export function MarkdownEdit() {
   const {title, isCommand, uploadQueued, theme} = useStore(store);
   const {text} = useStore(myStore);
   function onChange(t:string) {
      myStore.update(x => {
         x.text = t;
         x.rendered = false;
      })
      serverQueueUpload(() => myStore.data.text, 2000);
   }

   return (
      <div className="main markdown-display">
         {!isCommand && <div className="main-title" onClick={storeToggleMode}>{title} {uploadQueued ? "..." : ""}</div>}
         <CodeMirror 
            onChange={onChange}
            value={text || ""} 
            theme={theme == "dark" ? CodemirrorTheme : "light"} 
            extensions={[markdownExt({ base: markdownLanguage, completeHTMLTags: false }), eventHandlersExt]}
            basicSetup={{
               tabSize: 3,
               lineNumbers: false,
            }}
            height='dynamic'
            minHeight="10rem"
         />
         <div className="markdown-body" style={{marginTop: "1.5rem"}}><a href="#" onClick={e => { e.preventDefault(); storeToggleMode(); }}>Close Editor</a></div> 
      </div>
   );
}

