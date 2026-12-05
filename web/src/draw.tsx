import { Excalidraw, hashElementsVersion, MainMenu, serializeAsJSON } from "@excalidraw/excalidraw";
import "./excalidraw.css";
import {Store, useStore} from "./flux";
import {store, toggleTheme} from "./store";
import {AppState, BinaryFiles, type ExcalidrawInitialDataState} from "@excalidraw/excalidraw/types";
import {OrderedExcalidrawElement} from "@excalidraw/excalidraw/element/types";
import {serverQueueUpload, serverUpload} from "./server";

interface MyStore {
   key:number;
   initialState?:{elements?: readonly OrderedExcalidrawElement[], appState?: Partial<AppState>, files?: BinaryFiles};
   ready:boolean;
}

store.addListener(prevData => {
   if (store.data.mode == "draw") {
      if (prevData.numDownloads == 0 && store.data.numDownloads == 1 && !store.data.rawText) {
         myStore.update(x => {
            x.ready = true;
            x.key++;
         });
      }
      if (store.data.rawText && store.data.rawText != prevData.rawText && store.data.rawText != store.data.uploadLastText) {
         myStore.update(x => {
            x.initialState = JSON.parse(store.data.rawText);
            if (!x.initialState) {
               x.initialState = {};
            }
            if (!x.initialState.appState) {
               x.initialState.appState = {};
            }
            x.initialState.appState.theme = store.data.theme;
            x.ready = true;
            x.key++;
         });
      }
   }
});

const myStore = new Store<MyStore>("draw", { ready: false, key: 0 });

function onChange(elements: readonly OrderedExcalidrawElement[], appState: AppState, files: BinaryFiles) {
   const newHash = hashElementsVersion(elements);
   if (newHash !== uploadObject?.hash) {
      uploadObject = { elements, appState, files, hash: newHash };
      if (appState.theme != store.data.theme) {
         toggleTheme();
      }
      serverQueueUpload(() => {
         let x = serializeAsJSON(uploadObject!.elements, uploadObject!.appState, uploadObject!.files, "database");
         let y = JSON.parse(x);
         y.files = uploadObject?.files;
         return JSON.stringify(y);
      }, 2000);
   }
}

function TopRight() {
   const {uploadQueued} = useStore(store, ["uploadQueued"]);
   return <div style={{marginTop: "10px", fontSize: "12px"}}>{uploadQueued ? "Saving..." : "All Saved"}</div>;
}

export function Draw() {
   const {key, initialState, ready} = useStore(myStore);
   if (!ready) return null;
   return (
      <div style={{ height: "100%", width: "100%" }}>
         <Excalidraw 
            key={key}
            onChange={onChange}
            initialData={initialState}
            renderTopRightUI={() => <TopRight />}
         >
            <MainMenu>
               <MainMenu.DefaultItems.SaveAsImage />   
               <MainMenu.DefaultItems.SearchMenu />   
               <MainMenu.DefaultItems.ClearCanvas />   
               <MainMenu.DefaultItems.Help />   
               <MainMenu.DefaultItems.ToggleTheme />   
               <MainMenu.DefaultItems.ChangeCanvasBackground />   
            </MainMenu>
         </Excalidraw>
      </div>
   );
}

let uploadObject:{elements:readonly OrderedExcalidrawElement[], appState: AppState, files: BinaryFiles; hash:number}|null = null;

