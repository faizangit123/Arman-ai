import assert from 'node:assert/strict';
import test from 'node:test';
import {verifyOutlookDraft,outlookReplyInPage} from './mailProtocol.ts';

const address=address=>({emailAddress:{address}});
const owner='owner@example.org',recipient='friend@example.org';
const draft={id:'immutable',conversationId:'thread',isDraft:true,toRecipients:[address(recipient)],ccRecipients:[],bccRecipients:[]};
const sent={...draft,isDraft:false,from:address(owner),sentDateTime:'2026-01-01T12:00:00Z'};
const reply={id:'response',conversationId:'thread',isDraft:false,from:address(recipient),receivedDateTime:'2026-01-01T13:00:00Z'};
const matched=(items,original=sent)=>outlookReplyInPage(original,items,'thread','immutable',owner,recipient);
test('Outlook monitors only a verified draft with exactly the reviewed recipients',()=>{
  assert.deepEqual(verifyOutlookDraft(draft,recipient,[]),{message:'immutable',thread:'thread'});
  for(const change of [{toRecipients:[]},{ccRecipients:[address(owner)]},{bccRecipients:[address(owner)]},{bccRecipients:undefined},{isDraft:false}]){
    assert.throws(()=>verifyOutlookDraft({...draft,...change},recipient,[]));
  }
});
test('Outlook reply checks require the original submitted message and a later incoming message from the recipient',()=>{
  assert.equal(matched([reply]),true);
  for(const change of [{from:address(owner)},{isDraft:true},{conversationId:'elsewhere'},{receivedDateTime:'2025-12-31T23:59:59Z'}]){
    assert.equal(matched([{...reply,...change}]),false);
  }
  assert.throws(()=>matched([{...reply,receivedDateTime:undefined}]),/incomplete/);
  for(const change of [{from:address(recipient)},{isDraft:true},{id:'another'},{toRecipients:[]}]){
    assert.throws(()=>matched([reply],{...sent,...change}),/original/);
  }
});
