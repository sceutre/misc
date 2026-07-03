import {createRoot} from "react-dom/client";
import {useStore} from "./flux";
import "./main.css";
import {MarkdownEdit, MarkdownView} from "./markdown";
import {store, storeToggleMode, toggleTheme} from "./store";
import {search, serverDownloadLoop, titleSearch, uploadImage} from "./server";
import {ToasterInit} from "./toasts";
import {Draw} from "./draw";

function Page() {
   const {theme, mode} = useStore(store);
   return (
      <div className={`app ${theme}`}>
         { mode == "markdown" && <MarkdownView /> }
         { mode == "markdown-edit" && <MarkdownEdit /> }
         { mode == "draw" && <Draw /> }
         <ToasterInit />
      </div>
   );
}

init();

function init() {
   const info = parseMyUrl();
   store.update(x => {
      x.title = info.title;
      x.mode = (info.ext == "md" || info.ext == "rn") 
         ? "markdown" 
         : (info.ext == "draw" || info.ext == "sketch") 
         ? "draw" 
         : null;
      x.dataUrl = info.dataUrl;
      x.isCommand = info.ext == "rn";
      x.theme = localStorage.getItem("theme") == "light" ? "light" : "dark"
   });
   createRoot(document.getElementById("react")!).render( <Page /> );
   serverDownloadLoop(30000);

   (window as any).wikiEdit = storeToggleMode;
   (window as any).wikiUploadImage = uploadImage;
   (window as any).wikiSearch = search;
   (window as any).wikiTitleSearch = titleSearch;
   (window as any).wikiToggleTheme = toggleTheme;
}


function parseMyUrl() {
   const pathname = decodeURIComponent(window.location.pathname.substring(1));
   let p = pathname.substring(pathname.indexOf("/app/") + 5)
   let ix = p.lastIndexOf(".");
   if (ix < 0) {
      ix = p.length;
      p = p + ".md";
   }
   let title = p.substring(0, ix);
   let ext = p.substring(ix + 1);
   switch (ext.toLowerCase()) {
      case "md":
      case "rn":
      case "draw":
      case "sketch":
         break;
      default:
         title = p;
         ext = "md";
         break;
   }
   let dataUrl = "/data/" + title.replace(/[^a-zA-Z0-9]/g, "_") + "." + ext;
   let params = window.location.search ? new URLSearchParams(window.location.search) : null;
   if (ext == "rn" && params) {
      let command = params.get("command") || "listing";
      let args = params.get("args") || ".*";
      dataUrl = `/comms/${command}/${args}`
   }

   return {
      title,
      ext,
      params,
      dataUrl
   }
}