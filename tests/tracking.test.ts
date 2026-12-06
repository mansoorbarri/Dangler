import test from "node:test";
import assert from "node:assert/strict";
import { isReviewed, trackingState, mergeTracking, updateTracking, APPLICATION_STAGES, stageLabel, stampTimes, trackingTimes } from "../app/shared/tracking.ts";

test("legacy saved and applied roles become independent dimensions",()=>{
 assert.deepEqual(trackingState({status:"saved"}),{shortlisted:true,applicationStatus:"",viewed:false});
 assert.deepEqual(trackingState({status:"applied"}),{shortlisted:false,applicationStatus:"applied",viewed:false});
 assert.deepEqual(trackingState({status:"applied",shortlisted:true,applicationStatus:""}),{shortlisted:true,applicationStatus:"",viewed:false});
});
test("application progress never changes the shortlist",()=>{
 for(const shortlisted of [false,true]){
  let state=trackingState({shortlisted,applicationStatus:""});
  for(const stage of APPLICATION_STAGES){state=updateTracking(state,"applicationStatus",stage.value);assert.equal(state.shortlisted,shortlisted);assert.equal(state.applicationStatus,stage.value);}
  state=updateTracking(state,"applicationStatus","");assert.equal(state.shortlisted,shortlisted);assert.equal(state.applicationStatus,"");
 }
});
test("shortlisting never changes application progress",()=>{
 for(const stage of APPLICATION_STAGES){
  const state=trackingState({shortlisted:false,applicationStatus:stage.value});
  const saved=updateTracking(state,"shortlisted","true");assert.equal(saved.applicationStatus,stage.value);assert.ok(saved.shortlisted);
  const removed=updateTracking(saved,"shortlisted","false");assert.equal(removed.applicationStatus,stage.value);assert.equal(removed.shortlisted,false);
 }
});
test("cross-site records combine shortlist and the latest application stage",()=>{
 const merged=mergeTracking([{status:"saved"},{applicationStatus:"applied",updatedAt:"2026-10-12T10:00:00Z"},{applicationStatus:"assessment_centre",updatedAt:"2026-10-13T10:00:00Z"}]);
 assert.deepEqual(merged,{shortlisted:true,applicationStatus:"assessment_centre",viewed:false});
 assert.equal(stageLabel(merged.applicationStatus),"Assessment centre (AC)");
});
test("invalid updates are rejected",()=>{
 const state={shortlisted:true,applicationStatus:"applied" as const,viewed:false};
 for(const [field,value] of [["applicationStatus","unknown"],["shortlisted","yes"],["status","rejected"],["viewed","maybe"]])assert.throws(()=>updateTracking(state,field,value));
});
test("viewing separates reviewed roles from new ones without touching other dimensions",()=>{
 const fresh=trackingState({});assert.equal(isReviewed(fresh),false);
 const seen=updateTracking(fresh,"viewed","true");assert.ok(isReviewed(seen));assert.equal(seen.shortlisted,false);assert.equal(seen.applicationStatus,"");
 assert.equal(isReviewed(updateTracking(seen,"viewed","false")),false);
 for(const stage of APPLICATION_STAGES)assert.ok(isReviewed(trackingState({applicationStatus:stage.value})));
 assert.ok(isReviewed(trackingState({shortlisted:true})));
 assert.ok(mergeTracking([{},{viewed:true}]).viewed);
});
test("list times stamp on entry, persist while listed and clear on exit",()=>{
 const none=trackingTimes([]),fresh=trackingState({});
 const shortlisted=updateTracking(fresh,"shortlisted","true");
 const t1=stampTimes(fresh,shortlisted,none,100);
 assert.deepEqual(t1,{reviewedAt:100,shortlistedAt:100,appliedAt:0});
 const applied=updateTracking(shortlisted,"applicationStatus","applied");
 const t2=stampTimes(shortlisted,applied,t1,200);
 assert.deepEqual(t2,{reviewedAt:100,shortlistedAt:100,appliedAt:200});
 // Moving through stages keeps the original application time.
 assert.equal(stampTimes(applied,updateTracking(applied,"applicationStatus","interview"),t2,300).appliedAt,200);
 const unsaved=updateTracking(applied,"shortlisted","false");
 assert.equal(stampTimes(applied,unsaved,t2,400).shortlistedAt,0);
});
test("legacy rows without list times fall back to their write time",()=>{
 const times=trackingTimes([{shortlisted:true,updatedAt:"2026-10-12T10:00:00Z"},{applicationStatus:"applied",appliedAt:5}]);
 assert.equal(times.shortlistedAt,Date.parse("2026-10-12T10:00:00Z"));
 assert.equal(times.appliedAt,5);
});
