export const zones = ['nursery','field','fence','flowers','road','water','share','barn'] as const;
export type Zone = typeof zones[number];
export type Point = [number, number]; // integer [x,y], top left is 0,0. x right, y down
export type Draft = {
  cells: number[]; // selected indices y * cols + x. for piece jobs, placed footprint in same format
  edges: string[]; // unit edges "h:x:y" or "v:x:y" at left/top VERTEX
  number: string; // optional number field as digits
  values: number[]; // water and barn controls
  rotation?: number; flipped?: boolean; // piece UI
};
export const emptyDraft = (): Draft => ({cells:[],edges:[],number:'',values:[]});
export interface Grid {
  cols:number; rows:number;
  fixed?:number[]; // existing green crops, cannot select
  blocked?:number[]; // grey rocks, cannot select
  target?:number[]; // dashed outlines on grid
  axis?:'vertical'|'horizontal'|'diagonal'|'anti'|'center'|'both'; // diagonal top left to bottom right
  mode:'paint'|'edges'|'piece';
  piece?: Point[]; // relative coordinates; rotate clockwise and normalize to top-left of bounding box each time
  flip?:boolean; // allow mirror
}
export interface Job {
  title:string; // short Chinese action heading
  prompt:string; // English question
  action:string; // short Chinese instructions
  hint:string; // Chinese
  numberLabel?:string; // optional short Chinese label
  grid?:Grid;
  initial?:Partial<Draft>;
  check:(draft:Draft)=>string; // empty string on success, otherwise specific feedback in Chinese
  example:Partial<Draft>;
}
export type JobMaker = (level:number, step:number)=>Job; // level 0-4, step 0-14
