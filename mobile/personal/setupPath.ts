export const stages=['welcome','personalize','accounts','access','voice','ready'] as const;
export type SetupStage=(typeof stages)[number];
export function isSetupStage(value:unknown):value is SetupStage {
  return typeof value==='string'&&stages.some(s=>s===value);
}
export function nextSetupStep(stage:SetupStage,skip:boolean):SetupStage|null {
  if(skip&&(stage==='welcome'||stage==='voice'||stage==='ready'))return null;
  return stages[stages.indexOf(stage)+1]??null;
}
export function previousSetupStep(stage:SetupStage) {
  return stages[Math.max(0,stages.indexOf(stage)-1)];
}
