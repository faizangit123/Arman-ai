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
