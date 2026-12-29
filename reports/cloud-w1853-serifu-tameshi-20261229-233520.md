# 雲で回した：`w1853-serifu-tameshi.js`

| | |
|---|---|
| 走り | [52637457076](https://github.com/kfsr148-art/koushu-handan/actions/runs/52637457076) （696 回目） |
| 刻 | 2026-12-29 23:35:20 UTC |
| 台本 | `scratchpad/jobs/w1853-serifu-tameshi.js` |
| 機械 | ubuntu-latest（雲）。**VAIO では回していない** |

## 出たもの

```
fatal: invalid object name 'ace7e9405'.
node:child_process:1049
    throw err;
    ^

Error: Command failed: git -C /home/runner/work/koushu-handan/koushu-handan show ace7e9405:koushu-handan.html
fatal: invalid object name 'ace7e9405'.

    at genericNodeError (node:internal/errors:986:15)
    at wrappedFn (node:internal/errors:540:14)
    at checkExecSyncError (node:child_process:1010:11)
    at Object.execFileSync (node:child_process:1046:15)
    at /home/runner/work/koushu-handan/koushu-handan/scratchpad/jobs/w1853-serifu-tameshi.js:16:114
    at Array.forEach (<anonymous>)
    at Object.<anonymous> (/home/runner/work/koushu-handan/koushu-handan/scratchpad/jobs/w1853-serifu-tameshi.js:16:18)
    at Module._compile (node:internal/modules/cjs/loader:1941:14)
    at Object..js (node:internal/modules/cjs/loader:2072:10)
    at Module.load (node:internal/modules/cjs/loader:1663:32) {
  status: 128,
  signal: null,
  output: [
    null,
    Buffer(0) [Uint8Array] [],
    Buffer(40) [Uint8Array] [
      102, 97, 116,  97, 108,  58,  32, 105, 110,
      118, 97, 108, 105, 100,  32, 111,  98, 106,
      101, 99, 116,  32, 110,  97, 109, 101,  32,
       39, 97,  99, 101,  55, 101,  57,  52,  48,
       53, 39,  46,  10
    ]
  ],
  pid: 7724,
  stdout: Buffer(0) [Uint8Array] [],
  stderr: Buffer(40) [Uint8Array] [
    102, 97, 116,  97, 108,  58,  32, 105, 110,
    118, 97, 108, 105, 100,  32, 111,  98, 106,
    101, 99, 116,  32, 110,  97, 109, 101,  32,
     39, 97,  99, 101,  55, 101,  57,  52,  48,
     53, 39,  46,  10
  ]
}

Node.js v24.24.0
```

**終了コード 1／0秒**
