# Review at a glance calibration

Run from the repository root after installing the pinned dependencies:

```sh
PROMPTFOO_DISABLE_TELEMETRY=1 PROMPTFOO_DISABLE_UPDATE=1 PROMPTFOO_CONFIG_DIR=.promptfoo \
  node --require ./evals/failure-reporting/offline.js \
  ./node_modules/promptfoo/dist/src/entrypoint.js eval \
  -c evals/review-overview/promptfooconfig.yaml \
  --no-cache --no-write --no-share --no-progress-bar
```

The positive fixture uses [PR #130's CI checkout and test receipt](https://github.com/pertrai1/my-opencode/actions/runs/49118940814/job/151095550847)
and [CodeRabbit's skipped pre-merge rows](https://github.com/pertrai1/my-opencode/pull/130#issuecomment-7673687277).
The negative examples change individual claims. A calibration case passes when
the checker finds exactly the expected problems, including none for the positive.
The expected strings are fixture data, not required wording in real reviews.

Echo and the network-blocking preload make this a no-model calibration. It does
not grade arbitrary reviews, run OpenCode, or replace the separate
[compact risk calibration](../review-risk/README.md).
