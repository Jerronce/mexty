import { strict as assert } from 'node:assert';
import { randomUUID } from 'node:crypto';
import { deleteApp, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAdditionalUserInfo, getAuth, GithubAuthProvider, signInWithCredential, signOut } from 'firebase/auth';

// Test only. A fake key and fixed localhost emulator cannot write real accounts.
const app = initializeApp({ apiKey:'demo-key-never-valid-in-production', projectId:'demo-mexty-qa' },'mexty-emulator-qa');
try {
  const auth=getAuth(app);
  connectAuthEmulator(auth,'http://127.0.0.1:9379',{disableWarnings:true});
  const issueFixtureCredential = (id) => GithubAuthProvider.credential(JSON.stringify({
    sub:id, email:id+'@example.test', email_verified:true, name:'Mexty Emulator Fixture',
  }));
  const id=randomUUID();
  const first=await signInWithCredential(auth,issueFixtureCredential(id));
  assert.equal(getAdditionalUserInfo(first)?.isNewUser,true);
  assert.equal(first.user.providerData[0]?.providerId,'github.com');
  await signOut(auth);
  assert.equal(auth.currentUser,null);
  const second=await signInWithCredential(auth,issueFixtureCredential(id));
  assert.equal(getAdditionalUserInfo(second)?.isNewUser,false);
  assert.equal(second.user.uid,first.user.uid);
  await signOut(auth);
  const other=await signInWithCredential(auth,issueFixtureCredential(randomUUID()));
  assert.notEqual(other.user.uid,first.user.uid);
  await signOut(auth);
  assert.equal(auth.currentUser,null);
  console.info('Firebase Auth emulator: first sign-up, returning identity, separate second account and sign-out passed.');
} finally {
  await deleteApp(app);
}
