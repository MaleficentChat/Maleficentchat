const assert=require("node:assert/strict");
const {pool,persistState}=require("../db");

function fakeClient({failOnUserUpdate=false}={}){
  const calls=[];let released=false;
  return {
    calls,get released(){return released;},
    client:{
      async query(sql,params=[]){
        const text=String(sql).trim().replace(/\\s+/g," ");
        calls.push({sql:text,params});
        if(failOnUserUpdate&&/UPDATE users AS u/.test(text))throw new Error("simulated database failure");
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
  try{
    const state={
      settings:{feature_grants:{upload:true},legacy_state:{settings:{oldSetting:true},goldTransactions:[{id:"legacy"}]}},
      users:[{id:"1",username:"Maleficent",passwordHash:"hash",rank:"DEVELOPER",gold:9,xp:20,diamonds:30,avatar:"/a.png",birthDate:"2000-01-01",gender:"",bio:"",email:"",vipExpiresAt:1700000000000,isPremium:false,authTokenVersion:2,giftsReceived:[],profileBorderId:"frame-orange",settings:{usernameColor:"#ff9d4d"},customField:"keep"}],
      bannedWords:[" Foo ","foo","BAR"],
      messages:[{id:"room-msg"}],privateMessages:[{id:"pm"}],rooms:[{id:2}]
    };
    await persistState(state);
    assert.equal(state.settings.legacy_state,undefined,"archived legacy data must be removed from live settings after commit");
    await persistState(state);
  }finally{pool.connect=original;}
  const sql=fake.calls.map(x=>x.sql);
  assert.equal(fake.calls.filter(x=>/legacy_state_archive/.test(x.sql)).length,1,"stale legacy backup must be archived only once");
  const archiveCall=fake.calls.find(x=>/legacy_state_archive/.test(x.sql));
  assert.deepEqual(JSON.parse(archiveCall.params[0]),{settings:{oldSetting:true},goldTransactions:[{id:"legacy"}]});
  assert.equal(sql.filter(x=>/UPDATE users AS u/.test(x)).length,2,"each save should batch users into one UPDATE");
  assert.equal(sql[0],"BEGIN");
  assert.equal(sql.filter(x=>/UPDATE users AS u/.test(x)).length,1,"users must update in one batch");
  assert.equal(sql.filter(x=>/^DELETE FROM filter_words/.test(x)).length,1);
  assert.equal(sql.filter(x=>/INSERT INTO filter_words/.test(x)).length,1,"filter words must insert in one batch");
  assert.equal(sql.at(-1),"COMMIT");
  const userRows=JSON.parse(fake.calls.find(x=>/UPDATE users AS u/.test(x.sql)).params[0]);
  assert.equal(userRows.length,1);
  assert.equal(userRows[0].id,1);
  assert.equal(userRows[0].password,"hash");
  assert.equal(userRows[0].profile_data.customField,"keep");
  assert.equal(userRows[0].profile_data.passwordHash,undefined);
  assert.deepEqual(fake.calls.find(x=>/INSERT INTO filter_words/.test(x.sql)).params[0],["foo","bar"]);
  const legacy=JSON.parse(fake.calls.find(x=>/legacy_state/.test(x.sql)).params[0]);
  assert.equal(legacy.users,undefined);
  assert.equal(legacy.messages,undefined);
  assert.equal(legacy.privateMessages,undefined);
  assert.equal(legacy.rooms,undefined);\n  assert.equal(legacy.settings.legacy_state,undefined,"legacy_state must not recursively nest inside persisted settings");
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
(async()=>{await testBatchedTransaction();await testRollbackOnFailure();console.log("Database persistence batching and rollback tests passed.");})().catch(error=>{console.error(error);process.exitCode=1;});
