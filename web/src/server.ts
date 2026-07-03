import {store} from "./store";
import toast from "react-hot-toast";
import {toastGetSearchString} from "./toasts";

const uploaderElem = document.getElementById("fileUploader")! as HTMLInputElement;

uploaderElem.addEventListener("change", () => {
    const files = uploaderElem.files;
    if (files && files.length > 0) {
      for (const file of files) {
         file.arrayBuffer().then(b => {
            serverUploadBinary(b, file.name);
         });
      }
   }
});

export async function serverDownloadLoop(millis:number) {
   let footerPromise = (store.data.mode == "markdown" || store.data.mode == "markdown-edit") ? fetch("/data/Footer.md") : null;
   let rawFooterText = "";
   while (true) {
      const resp = await fetch(store.data.dataUrl);
      if (footerPromise) {
         const resp1 = await footerPromise;
         if (resp1.ok) {
            rawFooterText = await resp1.text();
         }
         footerPromise = null;
      }
      if (resp.ok || resp.status == 404) {
         const text = resp.ok ? await resp.text() : "";
         if (!store.data.uploadQueued && !store.data.uploadInProgress) {
            store.update(x => {
               x.numDownloads++;
               x.rawText = text;
               x.rawFooterText = rawFooterText;
            });
         }
      }
      if (store.data.isCommand) break;
      await wait(millis);
   }
}

export async function serverUploadBinary(data:ArrayBuffer, name:string) {
   const res = await fetch("/data/" + name, {
      method: "POST",
      body: data
   });
   if (res.ok) {
      toast.success("Upload successful");
   } else {
      toast.error("Upload failed");
   }
}

export async function serverUpload(data:string) {
   const res = await fetch(store.data.dataUrl, {
      method: "POST",
      body: data
   });
   if (!res.ok) {
      toast.error("Unable to update server");
   }
}

export function uploadImage() {
   uploaderElem.click();
}

function wait(tm: number) {
   return new Promise((resolve, reject) => {
      setTimeout(() => resolve(true), tm);
   });
}

export function search() {
   toastGetSearchString().then(str => {
      window.location.href = "comms.rn?command=search&args=" + encodeURIComponent(str);
   });
}

export function titleSearch() {
   toastGetSearchString().then(str => {
      window.location.href = "comms.rn?command=listing&args=" + encodeURIComponent(str);
   });
}

export function serverQueueUpload(getText:()=>string, timeout:number) {
   const {isCommand, uploadInProgress, uploadQueued, uploadWhenDone} = store.data;
   if (isCommand) {
      return;
   }
   if (uploadInProgress) {
      if (!uploadWhenDone) store.update(x => x.uploadWhenDone = () => serverQueueUpload(getText, timeout));
      return;
   }
   if (uploadQueued) {
      return;
   }
   store.update(x => {
      x.uploadQueued = true;
      x.uploadInProgress = false;
      x.uploadWhenDone = null;
   });
   setTimeout(() => {
      const text = getText();
      store.update(x => {
         x.uploadInProgress = true;
      });
      serverUpload(text).then(r => {
         const whenDoneFn = store.data.uploadWhenDone;
         store.update(x => {
            x.uploadInProgress = false;
            x.uploadQueued = false;
            x.uploadWhenDone = null;
            x.uploadLastText = text;
            x.rawText = text;
         });
         if (whenDoneFn) whenDoneFn();
      });
   }, timeout);
}
