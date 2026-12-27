// Keys until the simulation contract is wired.
export const eventSound = {
  hit: (weapon: string, material: string, kind: string)=>`hit.${weapon}.${material}.${kind}`,
  swing: (weapon: string)=>'swing.'+weapon,
  shoot: (weapon: string)=>weapon+'.launch',
  flight: (weapon: string)=>weapon+'.flight',
  impact: (weapon: string)=>weapon+'.impact',
  step: (surface: string)=>'step.'+surface,
  drop: (rarity: string)=>'loot.'+rarity,
  windup: (enemy: string)=>enemy+'.windup',
  alert: (enemy: string)=>enemy+'.voice',
  kill: (enemy: string)=>enemy+'.death',
  roll:'roll', damage:'hurt', death:'death', potion:'potion', flash:'flash',
  chest:'chest', embers:'embers', upgrade:'upgrade', salvage:'salvage',
  beacon:'beacon', lantern:'lantern', levelUp:'level'
}
