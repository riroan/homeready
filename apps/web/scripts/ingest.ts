// 새벽 배치를 한 번 돌리고 끝난다. 쿠버네티스 CronJob(deploy/k8s/cronjob.yaml)이 cron 노드에서 부른다.
// 이미지에는 build:ingest 로 묶은 ingest.cjs 로 들어간다.
import { db } from '../lib/db';
import { runIngest } from '../lib/ingest';

runIngest()
  .then((r) => {
    if (r === null) console.log('[ingest] 다른 배치가 돌고 있어 건너뜀');
  })
  .catch((e) => {
    console.error('[ingest] 실패', e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => db().end());
