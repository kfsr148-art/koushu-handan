# w625 マスコットの切れ（雲で作成）

- 大きさ 240x272・30fps・H.264 baseline・ts・音 無音の AAC トラックあり（48kHz mono 16k）
- 字体：/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc（日本語の字あり）
- 絵：seme=GIF /home/runner/work/koushu-handan/koushu-handan/reports/w676/hantei_seme_flip.gif／mamori=GIF /home/runner/work/koushu-handan/koushu-handan/reports/w676/hantei_mamori.gif／matsu=色の切れ
- 切れの数：状態ごとに 3 本（輪）・全部で 9 本・合計 225224 バイト

| 切れ | 長さ(秒) | バイト | ffprobe |
|---|---|---|---|
| seme-0.ts | 1.021 | 36096 | `[{"codec_name":"h264","profile":"Constrained Baseline","width":240,"height":272,"r_frame_rate":"30/1"},{"codec_name":"aac","profile":"LC","r_frame_rate":"0/0"}]` |
| seme-1.ts | 1.021 | 30456 | `[{"codec_name":"h264","profile":"Constrained Baseline","width":240,"height":272,"r_frame_rate":"30/1"},{"codec_name":"aac","profile":"LC","r_frame_rate":"0/0"}]` |
| seme-2.ts | 1.021 | 31772 | `[{"codec_name":"h264","profile":"Constrained Baseline","width":240,"height":272,"r_frame_rate":"30/1"},{"codec_name":"aac","profile":"LC","r_frame_rate":"0/0"}]` |
| mamori-0.ts | 1.021 | 27072 | `[{"codec_name":"h264","profile":"Constrained Baseline","width":240,"height":272,"r_frame_rate":"30/1"},{"codec_name":"aac","profile":"LC","r_frame_rate":"0/0"}]` |
| mamori-1.ts | 1.021 | 32900 | `[{"codec_name":"h264","profile":"Constrained Baseline","width":240,"height":272,"r_frame_rate":"30/1"},{"codec_name":"aac","profile":"LC","r_frame_rate":"0/0"}]` |
| mamori-2.ts | 1.021 | 30832 | `[{"codec_name":"h264","profile":"Constrained Baseline","width":240,"height":272,"r_frame_rate":"30/1"},{"codec_name":"aac","profile":"LC","r_frame_rate":"0/0"}]` |
| matsu-0.ts | 1.021 | 12032 | `[{"codec_name":"h264","profile":"Constrained Baseline","width":240,"height":272,"r_frame_rate":"30/1"},{"codec_name":"aac","profile":"LC","r_frame_rate":"0/0"}]` |
| matsu-1.ts | 1.021 | 12032 | `[{"codec_name":"h264","profile":"Constrained Baseline","width":240,"height":272,"r_frame_rate":"30/1"},{"codec_name":"aac","profile":"LC","r_frame_rate":"0/0"}]` |
| matsu-2.ts | 1.021 | 12032 | `[{"codec_name":"h264","profile":"Constrained Baseline","width":240,"height":272,"r_frame_rate":"30/1"},{"codec_name":"aac","profile":"LC","r_frame_rate":"0/0"}]` |
