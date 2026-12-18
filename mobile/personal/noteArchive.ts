export function validatedNotes(raw:unknown):string[]{
  if(!Array.isArray(raw)||!raw.length||raw.length>500)throw Error('Choose a backup with 1 to 500 notes.');
  const rows=new Set<string>();
  for(const note of raw){
    if(typeof note!=='string'||!note.trim()||note.length>4000||note.includes('\0'))throw Error('Invalid note in backup.');
    rows.add(note);
  }
  return [...rows];
}
export function packNotes(rows:string[]){
  return JSON.stringify({format:'arman-notes',version:1,notes:validatedNotes(rows)});
}
export function unpackNotes(text:string){
  const parsed=JSON.parse(text);
  if(parsed?.format!=='arman-notes'||parsed.version!==1)throw Error('Unsupported backup.');
  return validatedNotes(parsed.notes);
}
