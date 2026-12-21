import type { ScriptRecord } from "@/types";import {demoScripts} from "@/lib/data";
export type LocalState={scripts:ScriptRecord[];favorites:string[];comments:Record<string,string[]>;reports:string[];user:{username:string;bio:string}|null};
const key="scriptvault:v1";export const initialState=():LocalState=>({scripts:demoScripts,favorites:[],comments:{},reports:[],user:null});
export function loadState():LocalState{if(typeof window==="undefined")return initialState();try{const raw=localStorage.getItem(key);if(!raw)return initialState();const data=JSON.parse(raw) as LocalState;return {...initialState(),...data,scripts:Array.isArray(data.scripts)?data.scripts:demoScripts}}catch{return initialState()}}
export function saveState(state:LocalState){try{localStorage.setItem(key,JSON.stringify(state))}catch{}}
