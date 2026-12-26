import {test} from 'node:test';
import assert from 'node:assert/strict';
import {conflict} from '../intelligence/publicEvidence.ts';

test('explained roles bind by direction in both word orders without a second judge',()=>{
  for(const [question,ok,swapped] of [
    ['Why does friction cause heating?', 'Heating happens because of friction.', 'Friction results from heating.'],
    ['How does erosion lead to sedimentation?', 'Erosion leads to sedimentation.', 'Sedimentation causes erosion.'],
    ['Humidity ki wajah se condensation kyun hota hai?', 'Condensation happens because of humidity.', 'Condensation ki wajah se humidity hoti hai.'],
    ['घर्षण के कारण गर्मी क्यों होती है?', 'घर्षण की वजह से गर्मी होती है।', 'गर्मी के कारण घर्षण होता है।']
  ]){
    assert.equal(conflict(question,ok),undefined,ok);
    assert.equal(conflict(question,swapped),'uncertain',swapped);
  }
  assert.equal(conflict('Does fog cause cooling?', 'Cooling causes fog.'),undefined);
  assert.equal(conflict('Why does stress cause fatigue?', 'It can be due to lack of rest.'),undefined);
});

test('opposite changes to one property require evidence while different properties can move in opposite directions',()=>{
  assert.equal(conflict('Why does adding salt lower the freezing point?', 'Salt raises the freezing point of water.'),'uncertain');
  assert.equal(conflict('How does insulation reduce heat loss?', 'Insulation increases heat loss.'),'uncertain');
  assert.equal(conflict('Why does a sail increase speed?', 'Pressure falls on the curved side of the sail.'),undefined);
  assert.equal(conflict('Why does the temperature drop at night?', 'The surface cools as it radiates energy.'),undefined);
  assert.equal(conflict('How does a compass work?', 'A compass aligns with the magnetic field.'),undefined);
  assert.equal(conflict('Why does a balloon float?', 'A printer is a device used to produce paper copies.'),'off-topic');
  assert.equal(conflict('What is the largest planet?', 'Jupiter.'),undefined);
});
test('count equivalence is scoped to the same technical property',async()=>{
  const {countAgreement}=await import('../intelligence/publicEvidence.ts');
  const fact=['The device has three lenses and an adjustable aperture.'];
  assert.ok(countAgreement('The device has 3 lenses.',fact));
  assert.ok(countAgreement('Is device mein teen lenses hain.',fact));
  assert.ok(!countAgreement('The device has 3 apertures.',fact));
  assert.ok(!countAgreement('The device has 4 lenses.',fact));
  assert.ok(!countAgreement('It weighs two kg.',['It weighs 2 g.']));
  assert.ok(!countAgreement('It weighs 2 kg.',['It weighs about 2 kg.']));
  assert.ok(!countAgreement('It weighs 2 kg.',['It weighs 1–2 kg.']));
  assert.ok(!countAgreement('It weighs 2 kg.',['It weighs two kg.','It weighs 3 kg.']));
});

test('distinguish the changing property from the cause of the change',()=>{
  assert.equal(conflict('Why does warm air rise?', 'Warming the air reduces its density.'),undefined);
  assert.equal(conflict('Why does exercise increase endurance?', 'Exercise reduces stress.'),undefined);
  assert.equal(conflict('Why does the pressure increase?', 'Cooling reduces the pressure.'),'uncertain');
  assert.equal(conflict('Why does the pressure rise in this chamber?', 'The pressure falls in this chamber.'),'uncertain');
});
