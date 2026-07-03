import {Store} from "./flux";
import {markedParse} from "./markdownLib";

export interface MyStore {
   theme: "dark"|"light";
   title: string;
   dataUrl: string;
   mode: "markdown"|"markdown-edit"|"draw"|null;
   isCommand: boolean;
   rawText: string;
   rawFooterText: string;
   numDownloads: number;
   uploadQueued: boolean;
   uploadInProgress: boolean;
   uploadWhenDone: (()=>void)|null;
   uploadLastText: string;
}

export const store = new Store<MyStore>("General", {
   theme: "dark",
   title: "",
   dataUrl: "",
   mode: null,
   isCommand: false,
   rawText: "",
   rawFooterText: "",
   numDownloads: 0,
   uploadQueued: false,
   uploadInProgress: false,
   uploadWhenDone: null,
   uploadLastText: ""
});


export function storeToggleMode() {
   const {mode} = store.data;
   if (mode == "markdown") {
      store.update(x => x.mode = "markdown-edit");
   } else if (mode == "markdown-edit") {
      store.update(x => x.mode = "markdown");
   }
}

export function toggleTheme() {
   const {theme} = store.data;
   store.update(x => {
      x.theme = theme == "dark" ? "light" : "dark";
   });
   localStorage.setItem("theme", store.data.theme);
}