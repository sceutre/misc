import {produce} from "immer";
import { ComponentType, Component, RefObject } from "react";
import { useEffect, useState, useReducer, useLayoutEffect } from "react";

export type Fn<T = any, V = any> = (arg: T) => V;
type FnId<T = any, V = any> = Fn<T,V> & { id: number };
type ConnectableComponent<DerivedProps, InlineProps> = 
      ComponentType<DerivedProps & InlineProps> & {getDerivedProps: (props:InlineProps) => DerivedProps, stores: Store<any>[]}

export type LoggerFn = (action: string, data: any) => void;

export class Store<T> {
   data: T;
   name: string;
   listeners: Fn<T>[] = [];

   constructor(name:string, defaultValues: T,) {
      this.data = Object.assign({}, defaultValues);
      this.name = name;
   }

   addListener(f: Fn<T>) {
      if (this.listeners.indexOf(f) < 0) this.listeners.push(f);
   }

   removeListener(f: Fn<T>) {
      this.listeners = this.listeners.filter(x => x !== f);
   }

   set<V extends keyof T>(attr:V, val: T[V]) {
      if (this.data[attr] !== val) {
         this.setData(produce(this.data, draft => { (draft as T)[attr] = val }));
      }
   }

   update(func: Fn<T>) {
      this.setData(produce(this.data, draft => { func(draft as T) }));
   }

   private setData(d: T) {
      if (d !== this.data) {
         let old = this.data;
         this.data = d;
         this.notify(old);
      }
   }

   notify(prev: T) {
      for (let fn of this.listeners) fn(prev);
   }

}

export function connect<DerivedProps, InlineProps={}>(TheComponent: ConnectableComponent<DerivedProps, InlineProps>) {

   const name = TheComponent.displayName || TheComponent.name || "Unnamed";
   return class Connected extends Component<InlineProps> {
      static displayName = "c(" + name + ")";

      private currentDerivedProps:DerivedProps|undefined = undefined;

      componentWillMount() {
         for (let s of TheComponent.stores) s.addListener(this.storeChanged);
      }

      componentWillUnmount() {
         for (let s of TheComponent.stores) s.removeListener(this.storeChanged);
      }

      shouldComponentUpdate(nextProps:InlineProps) {
         let nextDerivedProps:DerivedProps = TheComponent.getDerivedProps(nextProps);
         let shouldUpdate = !eq(this.props, nextProps) || !eq(this.currentDerivedProps, nextDerivedProps);
         if (shouldUpdate) {
            this.currentDerivedProps = nextDerivedProps;
         }
         return shouldUpdate;
      }

      storeChanged = () => {
         this.storeChangeImpl();
      };

      storeChangeImpl = () => {
         if (this.shouldComponentUpdate(this.props)) this.forceUpdate();
      };

      render() {
         if (!this.currentDerivedProps) {
            this.currentDerivedProps = TheComponent.getDerivedProps(this.props);
         }
         return <TheComponent {...this.props} {...this.currentDerivedProps} />;
      }

   }
}

export function useStore<T, V extends keyof T>(store:Store<T>, watchingOnly:V[]): Pick<T,V>;
export function useStore<T, V extends keyof T>(store:Store<T>): T;
export function useStore<T, V extends keyof T>(store:Store<T>, watchingOnly?:V[]): Pick<T,V>|T {

   function storeChanged(old:T) {
      let now = store.data;
      if (!watchingOnly) {
         forceUpdate();
         return;
      }
      for (let k of watchingOnly) {
         if (now[k] !== old[k]) {
            forceUpdate();
            return;
         }
      }
   }

   const [ignored, forceUpdate] = useReducer(x => x + 1, 0);

   useLayoutEffect(() => {
      store.addListener(storeChanged);
      return () => store.removeListener(storeChanged);
   }, []);

   return store.data as Pick<T,V>|T;
}

export function useContainerDimensions(myRef: RefObject<any>) {
   const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
   function handleResize() {
      setDimensions({
         width: (myRef && myRef.current && myRef.current.offsetWidth) || 0,
         height: (myRef && myRef.current && myRef.current.offsetHeight) || 0,
       })      
   }
   useEffect(() => {
      handleResize();
      window.addEventListener('resize', handleResize);
      return () => { window.removeEventListener('resize', handleResize);};
   }, [myRef]);
   return dimensions;
}

function eq(a: any, b: any): boolean {
   if (a === b) return true;
   if (a && b) {
      let aK = Object.keys(a);
      let bK = Object.keys(b);
      if (aK.length == bK.length) {
         for (let k of aK) if (!b.hasOwnProperty(k) || b[k] !== a[k]) return false;
         return true;
      }
   }
   return false;
}

