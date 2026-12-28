const assert=require("node:assert/strict");
const {pool,persistState}=require("../db");
assert.ok(pool.listenerCount("error")>0,"idle PostgreSQL client errors must be handled without crashing Node");
assert.equal(pool.options.keepAlive,true,"PostgreSQL connections should use TCP keepalive");
assert.equal(pool.options.connectionTimeoutMillis,10000,"database connection attempts must have a bounded timeout");
assert.equal(pool.options.idleTimeoutMillis,10000,"idle pool clients should be recycled predictably");

function fakeClient({failOnUserUpdate=false}={}){
  const calls=[];let released=false;
  return {
    calls,get released(){return released;},
    client:{
      async query(sql,params=[]){
        const normalized=String(sql).trim().replace(/\\s+/g," ");
        calls.push({sql:normalized,params});
        if(failOnUserUpdate&&/UPDATE users AS u/.test(normalized))throw new Error("simulated database failure");
        return {rowCount:0,rows:[]};
      },
      release(){released=true;}
    }
  };
}
async function testBatchedTransaction(){
  const original=pool.connect;
  const fake=fakeClient();
  pool.connect=async()=>fake.client;
  const state={
    settings:{feature_grants:{upload:true},legacy_state:{settings:{oldSetting:true},goldTransactions:[{id:"legacy"}]}},
    users:[{id:"1",username:"Maleficent",passwordHash:"hash",rank:"DEVELOPER",gold:9,xp:20,diamonds:30,avatar:"/a.png",birthDate:"2000-01-01",gender:"",bio:"",email:"",vipExpiresAt:1700000000000,isPremium:false,authTokenVersion:2,giftsReceived:[],profileBorderId:"frame-orange",settings:{usernameColor:"#ff9d4d"},customField:"keep"}],
    bannedWords:[" Foo ","foo","BAR"],
    messages:[{id:"room-msg"}],privateMessages:[{id:"pm"}],rooms:[{id:2}]
  };
  try{
    await persistState(state);
    assert.equal(state.settings.legacy_state,undefined,"archived legacy data must be removed from live settings after commit");
    await persistState(state);
  }finally{pool.connect=original;}
  const sql=fake.calls.map(x=>x.sql);
  assert.equal(sql.filter(x=>x==="BEGIN").length,2);
  assert.equal(sql.filter(x=>/UPDATE users AS u/.test(x)).length,2,"each save must batch users into one UPDATE");
  assert.equal(sql.filter(x=>/^DELETE FROM filter_words/.test(x)).length,2);
  assert.equal(sql.filter(x=>/INSERT INTO filter_words/.test(x)).length,2,"filter words must insert in one batch per save");
  assert.equal(sql.at(-1),"COMMIT");
  assert.equal(fake.calls.filter(x=>x.sql.includes("legacy_state_archive")).length,1,"stale backup must be archived once");
  const archiveCall=fake.calls.find(x=>x.sql.includes("legacy_state_archive"));
  assert.deepEqual(JSON.parse(archiveCall.params[0]),{settings:{oldSetting:true},goldTransactions:[{id:"legacy"}]});
  const legacyCall=fake.calls.find(x=>x.sql.includes("VALUES('legacy_state'"));
  const legacy=JSON.parse(legacyCall.params[0]);
  assert.equal(legacy.users,undefined);
  assert.equal(legacy.messages,undefined);
  assert.equal(legacy.privateMessages,undefined);
  assert.equal(legacy.rooms,undefined);
  assert.equal(legacy.settings.legacy_state,undefined,"legacy_state must not recursively nest inside persisted settings");
  const userRows=JSON.parse(fake.calls.find(x=>/UPDATE users AS u/.test(x.sql)).params[0]);
  assert.equal(userRows.length,1);
  assert.equal(userRows[0].id,1);
  assert.equal(userRows[0].password,"hash");
  assert.equal(userRows[0].gold,undefined,"routine snapshots must never write Gold balances");
  assert.equal(userRows[0].diamonds,undefined,"routine snapshots must never write Diamond balances");
  assert.equal(userRows[0].profile_data.customField,"keep");
  const bulkUpdate=fake.calls.find(x=>/UPDATE users AS u/.test(x.sql)).sql;
  assert.ok(!bulkUpdate.includes("gold=x.gold")&&!bulkUpdate.includes("diamonds=x.diamonds"),"bulk snapshots must not update wallet columns");
  assert.equal(userRows[0].profile_data.passwordHash,undefined);
  assert.deepEqual(fake.calls.find(x=>/INSERT INTO filter_words/.test(x.sql)).params[0],["foo","bar"]);
  assert.equal(fake.released,true);
}
async function testRollbackOnFailure(){
  const original=pool.connect;
  const fake=fakeClient({failOnUserUpdate:true});
  pool.connect=async()=>fake.client;
  try{
    await assert.rejects(()=>persistState({settings:{},users:[{id:1,username:"test"}],bannedWords:[]}),/simulated database failure/);
  }finally{pool.connect=original;}
  assert.equal(fake.calls.at(-1).sql,"ROLLBACK");
  assert.equal(fake.released,true);
}
(async()=>{await testBatchedTransaction();await testRollbackOnFailure();console.log("Database persistence batching, archive and rollback tests passed.");})().catch(error=>{console.error(error);process.exitCode=1;});
