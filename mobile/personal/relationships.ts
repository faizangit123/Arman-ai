export const roles = [
  'manager','boss','supervisor','colleague','assistant','doctor','dentist',
  'mother','mom','mum','father','dad','sister','brother','husband','wife',
  'partner','son','daughter','friend','best friend','roommate','teacher',
];
const rolePattern=roles.join('|');
const saveRelationship=new RegExp('^(?:please )?remember (?:that )?my ('+rolePattern+') is (.{1,100})$','i');
const forgetRelationship=new RegExp('^(?:please )?forget (?:who )?my ('+rolePattern+')(?: is)?$','i');

export function relationshipCommand(text:string){
  const phrase=text.trim().replace(/[.!?]+$/,'');
  const save=saveRelationship.exec(phrase);
  if(save)return {kind:'save',role:save[1].toLowerCase(),name:save[2].trim()} as const;
  const forget=forgetRelationship.exec(phrase);
  if(forget)return {kind:'forget',role:forget[1].toLowerCase()} as const;
}
export function recipientRole(recipient:string){
  const name=recipient.trim().toLowerCase().replace(/^my\s+/,'');
  return roles.includes(name)?name:undefined;
}
export function exactContactName(name:string){
  return name.normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase();
}
