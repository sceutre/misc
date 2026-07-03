import {useState} from 'react';
import toast, { Toaster } from 'react-hot-toast';


export function ToasterInit() {
   return <Toaster toastOptions={{
      style: {
         backgroundColor: "hsl(38, 20%, 20%)",
         color: "hsl(38, 20%, 65%)"
      },
      success: {
         iconTheme: {
            primary: '#1a661a',
            secondary: '#a49b89',
         },
      },
      error: {
         iconTheme: {
            primary: '#851d1d',
            secondary: '#a49b89',
         },
      }
   }}/>;
}

export function toastGetFilename(name:string) {
   return new Promise<string>((resolve, reject) => {
      toast(
         (t) => <GetString prefix="Choose filename:" onSuccess={resolve} onCancel={reject} toastId={t.id} initial={name} />,
         { duration: 1000000 }
      );
   });
}

export function toastGetSearchString() {
   return new Promise<string>((resolve, reject) => {
      toast(
         (t) => <GetString prefix="Search for:" onSuccess={resolve} onCancel={reject} toastId={t.id} initial={""} />,
         { duration: 1000000 }
      );
   });
}

function GetString(props: { prefix: string, onSuccess: (a:string) => void, onCancel: () => void, toastId: string, initial: string}) {
   const {prefix, onSuccess, onCancel, toastId, initial} = props;
   const [name, setName] = useState(initial);

   function ok() {
      toast.dismiss(toastId);
      onSuccess(name);
   }
   function dismiss() {
      toast.dismiss(toastId);
      onCancel();
   }
   return <div>
      <div>{prefix} <input autoFocus type="text" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key == "Enter") ok(); }}></input></div>
      <div style={{ marginTop: "6px", float: "right" }}><button onClick={ok}>OK</button> <button onClick={dismiss}>Cancel</button></div>
   </div>
}