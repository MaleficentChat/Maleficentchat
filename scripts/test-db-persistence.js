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
    await persistState({
      settings:{feature_grants:{upload:true}},
      users:[{id:"1",username:"Maleficent",passwordHash:"hash",rank:"DEVELOPER",gold:9,xp:20,diamonds:30,avatar:"/a.png",birthDate:"2000-01-01",gender:"",bio:"",email:"",vipExpiresAt:1700000000000,isPremium:false,authTokenVersion:2,giftsReceived:[],profileBorderId:"frame-orange",settings:{usernameColor:"#ff9d4d"},customField:"keep"}],
      bannedWords:[" Foo ","foo","BAR"],
      messages:[{id:"room-msg"}],privateMessages:[{id:"pm"}],rooms:[{id:2}]
    });
  }finally{pool.connect=original;}
  const sql=fake.calls.map(x=>x.sql);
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
  assert.equal(legacy.rooms,undefined);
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
