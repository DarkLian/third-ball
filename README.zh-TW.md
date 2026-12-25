# Third Ball：桌球模擬器

[English](README.md) | **繁體中文**

**開始玩：https://darklian.github.io/third-ball/** （請在電腦上用 Chrome 或 Edge 開啟，需要滑鼠和鍵盤）

[![八秒的比賽片段，從選手的眼睛看出去：繞網柱球、扣殺高吊球、背後擊球](media/preview.webp)](https://darklian.github.io/third-ball/media/match.mp4)

*Axiom 對 Axiom，從選手的眼睛看出去。點圖片可以看有聲音的完整比賽（4 分 24 秒）。*

遊戲完全免費。喜歡的話，歡迎[在 Ko-fi 贊助](https://ko-fi.com/darklian)。

遊戲有繁體中文介面，在開始畫面下方就能切換語言。

## 招式示範

都是在遊戲裡用第一人稱錄的，擊球前後有放慢。小滑鼠圖示顯示手怎麼移動、要按住哪些鍵。遊戲選單的「**招式示範**」也看得到同樣的影片。

<table>
<tr>
<td width="33%" valign="top"><img src="media/strokes/drive.gif" alt="正手平擊" width="100%"><br><b>正手平擊</b><br><kbd>不按鍵</kbd><br>把球拍對準圓圈，圓圈縮小時往前推。</td>
<td width="33%" valign="top"><img src="media/strokes/block.gif" alt="擋球" width="100%"><br><b>擋球</b><br><kbd>不按鍵</kbd><br>只要把球拍對準圓圈，不用推。</td>
<td width="33%" valign="top"><img src="media/strokes/loop.gif" alt="正手上旋（拉球）" width="100%"><br><b>正手上旋（拉球）</b><br><kbd>左鍵</kbd><br>先往後拉一點，再快速往前推。</td>
</tr>
<tr>
<td width="33%" valign="top"><img src="media/strokes/backhand.gif" alt="反手上旋（拉球）" width="100%"><br><b>反手上旋（拉球）</b><br><kbd>左鍵</kbd><br>快速往前推。球在身體前面或另一側時，會自動用反手。</td>
<td width="33%" valign="top"><img src="media/strokes/push.gif" alt="下旋搓球" width="100%"><br><b>下旋搓球</b><br><kbd>右鍵</kbd><br>遇到下旋球時，輕輕往前推。</td>
<td width="33%" valign="top"><img src="media/strokes/aim.gif" alt="控制方向" width="100%"><br><b>控制方向</b><br><kbd>左鍵</kbd><br>斜著推：往哪邊推，球就往哪邊走。</td>
</tr>
<tr>
<td width="33%" valign="top"><img src="media/strokes/hook.gif" alt="側旋拉球" width="100%"><br><b>側旋拉球</b><br><kbd>左鍵</kbd> + <kbd>Q</kbd><br>快速往前推。Q 往左摩擦球，E 往右摩擦球。</td>
<td width="33%" valign="top"><img src="media/strokes/fast.gif" alt="往前壓" width="100%"><br><b>往前壓</b><br><kbd>左鍵</kbd> + <kbd>W</kbd><br>球飛過來後按住 W，用力往前推。要打得準才會上桌。</td>
<td width="33%" valign="top"><img src="media/strokes/drop.gif" alt="近網短球" width="100%"><br><b>近網短球</b><br><kbd>右鍵</kbd> + <kbd>S</kbd><br>球飛過來後按住 S，輕輕往前推。</td>
</tr>
<tr>
<td width="33%" valign="top"><img src="media/strokes/banana.gif" alt="霸王擰（香蕉球擰拉）" width="100%"><br><b>霸王擰（香蕉球擰拉）</b><br><kbd>左鍵</kbd> + <kbd>E</kbd> + <kbd>W</kbd><br>反手位的台內短球：快速往前推。左手持拍時，把 E 換成 Q。</td>
<td width="33%" valign="top"><img src="media/strokes/smash.gif" alt="殺球" width="100%"><br><b>殺球</b><br><kbd>不按鍵</kbd><br>高球：把球拍對準圓圈，等球落下來再用力往前推。</td>
<td width="33%" valign="top"><img src="media/strokes/lob.gif" alt="高吊球" width="100%"><br><b>高吊球</b><br><kbd>S</kbd><br>提早按住 S 退到遠台，再輕輕往前推。</td>
</tr>
<tr>
<td width="33%" valign="top"><img src="media/strokes/topserve.gif" alt="上旋發球" width="100%"><br><b>上旋發球</b><br><kbd>空白鍵</kbd> + <kbd>左鍵</kbd><br>按空白鍵拋球，球落下時往前推過去。</td>
<td width="33%" valign="top"><img src="media/strokes/backserve.gif" alt="下旋發球" width="100%"><br><b>下旋發球</b><br><kbd>空白鍵</kbd> + <kbd>右鍵</kbd><br>按空白鍵拋球，球落下時輕輕往前推過去。</td>
<td width="33%" valign="top"><img src="media/strokes/sideserve.gif" alt="側旋發球" width="100%"><br><b>側旋發球</b><br><kbd>空白鍵</kbd> + <kbd>右鍵</kbd> + <kbd>E</kbd><br>按空白鍵拋球，先把滑鼠往左拉，球落下時往右掃過去。用 Q 時方向相反。</td>
</tr>
</table>

## 建議與問題回報

不管想法大小，都歡迎告訴我。

- **有建議、有疑問，或遇到錯誤：** 請[開一個 issue](https://github.com/DarkLian/third-ball/issues/new)。回報錯誤時，請寫下你做了什麼、發生了什麼事，以及使用的瀏覽器。
- **自己改好了：** 請[送出 pull request](https://github.com/DarkLian/third-ball/pulls)，送出前請先執行 `npm test`。

用中文或英文寫都可以。

## 建置

```sh
npm install --ignore-scripts
node build.mjs
```

完成後會產生 `table-tennis.html`，只有一個檔案，離線也能玩。只有「招式示範」的影片是分開的，放在 `media/strokes/`；沒有這個資料夾時，會從網路載入。

`index.html` 是放在網路上的版本，同樣只有一個檔案。要一起產生的話：

```sh
node build.mjs https://darklian.github.io/third-ball/
```

## 程式碼

### 遊戲本體

- `src/physics.js`：球的飛行（空氣阻力、馬格努斯效應），以及球與球桌、球網、地板、膠皮的碰撞，每 1 毫秒計算一次，並檢查途中的碰撞
- `src/solver.js`：算出揮拍時的拍面角度，不會直接動到球
- `src/player.js`：把滑鼠和鍵盤的操作變成球拍動作。輔助程度在 `ASSISTS` 表
  - 來球時才按下的 W 和 S 屬於這一拍（`MEANT`：往前壓，或收短），其他時候按下則是走位
  - 左右移動分成兩部分：`feet`（身體、視角和球拍一起移動，自動）和 `arm_`（球拍相對於身體的位置，只由滑鼠控制）
  - 擊球時機也算數（`WHEN`）：早打偏斜線，晚打偏直線。先把滑鼠往後拉是拉拍（`LOAD`）
- `src/ai.js`：七個機器人對手，實力在 `ROBOTS` 表。`choosePlan` 選球路，`work` 把它變成揮拍
- `src/feeds.js`：「練習接球」可以選的來球（`FEEDS`）、落點（`PLACES`），以及每一球的算法。想增加來球，就在 `FEEDS` 加一列，並在 `src/ui.js` 設定按鍵
- `src/moves.js`：招式示範的名稱、按鍵，以及每一招怎麼打。執行 `node build.mjs` 之後，用 `node tools/record.mjs [id]` 可以重錄（需要 Playwright 和 ffmpeg）
- `src/match.js`、`src/world.js`：規則和遊戲主迴圈，不需要 DOM，也能在 Node 執行

### 畫面

- `src/render/camera.js`：你的眼睛。對打時壓低，遇到高球時抬高，發球時靠近球的上方；正手發球時，就在那個身體的眼睛位置。視線高度超過 1.50 時，鏡頭會退到你身後
- `src/render/hands.js`：你看得到的兩隻手臂
  - 上臂穿著袖子，一定會延伸到畫面外；沒拿球拍的手在對打時幫你保持平衡，並避開球拍
  - `OwnShade` 是你身體的其他部分，只看得到影子
- `src/render/ownserve.js`：你自己的發球。壓低身體、側身站，手臂和球拍與端線平行，再隨著球起身、揮過球
  - 正手發球都從同一個預備姿勢開始；反手發球時面對對手
  - 正手發球的手臂接在完整的身體（`BODY`）上，姿勢參考頂尖選手的動作捕捉資料，並用機器人擺出來檢查過
  - 每一側、每個按鍵、每個摩擦方向各有四個姿勢。`BODY`、`BODY_O`、`BODY_B` 分別是正手發球、逆旋轉發球（參考樊振東）和反手發球（參考 Ovtcharov）的身體姿勢
  - 按 Q 球拍往左摩擦，按 E 往右，但球拍一定跟著你的手走；`player.js` 的 `serveStroke` 負責分辨引拍和揮拍
- `src/render/serves.js`：機器人的發球動作。哪個機器人用哪些動作，由 `ROBOTS` 的 `serve.mix` 決定
- `src/render/spirit.js`：球不在比賽中時對手的動作：七種參考知名慶祝動作的勝利舞（`DANCES`：Pip 跳 [Griddy](https://en.wikipedia.org/wiki/Griddy)、Dexter 跳 Peter Crouch 的機器人舞、Mira 跳 [Roger Milla](https://en.wikipedia.org/wiki/Roger_Milla) 的角旗舞、Viktor 做 C 羅的 Siu、Sora 跳江南 Style、Zenith 擺 Usain Bolt 的閃電手勢、Axiom 跳[月球漫步](https://people.howstuffworks.com/moonwalk.htm)）、短反應（`MOODS`），以及誰會做哪些（`NATURE`）。只是畫面，不影響球和比賽
- `src/render/spectator.js`：「觀看比賽」的鏡頭，由兩個機器人對打，你在旁邊看
- `src/pad.js`：畫面角落的小滑鼠：手剛才怎麼移動、按住了哪些鍵
- `src/render/` 的其他檔案、`src/ui.js`、`src/main.js`：畫面上的其他部分

### 聲音

- `src/audio.js`：播放聲音
- `src/hits.js`：球拍和球桌的擊球錄音，剪自 freesound_community 在 [Pixabay](https://pixabay.com/service/license-summary/) 上的「Ping pong sample」。錄音適用 Pixabay 內容授權，不適用本遊戲的授權
- `src/synth.js`：其他聲音，依照物體的振動計算出來；錄音無法播放時，擊球聲也由它產生
  - 球拍聲和球桌聲的比例，是依照 [Aj_ 的「Ping pong sounds」](https://opengameart.org/content/ping-pong-sounds)（CC0）裡的兩段錄音調整的，遊戲裡沒有收錄這兩段

## 測試

`npm test` 會執行主要的測試，也可以單獨執行：

<details>
<summary><b>身體、視角和球拍</b></summary>

| 檢查內容 | 指令 |
|---|---|
| 你的身體、視角和手臂 | `node test/person.mjs`<br>`node test/heights.mjs`<br>`node test/arm.mjs` |
| 從你的眼睛看到的畫面 | `node test/view.mjs` |
| 穩定視角 | `node test/steady.mjs` |
| 畫面上沒有東西會突然跳動 | `node test/nojumps.mjs` |
| 球拍像準星一樣移動 | `node test/crosshair.mjs` |
| 瞄準要靠玩家自己 | `node test/blind.mjs` |
| 你看到的球拍，就是實際擊球的球拍 | `node test/seeaim.mjs` |
| 球拍留在畫面內，揮早或揮晚仍打得到球 | `node test/air.mjs` |
| 球拍高度 | `node test/height.mjs` |
| 手腕感受到的球拍重量 | `node test/wrist.mjs` |
| 全身如何帶動揮拍 | `node test/alive.mjs` |
| 每次揮拍時的上半身 | `node test/torso.mjs` |
| 每一次揮拍擊球後都會順暢帶完，不會停頓或跳動 | `node test/arc.mjs` |
| 正手和反手各自的站位、視線和伸手距離 | `node test/common.mjs` |
| 你的球拍，以及從哪一側發球 | `node test/own.mjs` |
| 用按鍵走動 | `node test/walk.mjs` |
| 沒有人會走進球桌裡 | `node test/walkin.mjs 6 5 60` |
| 對照真實選手的身體和頭戴攝影機畫面：擊球瞬間不跳動、手臂不脫離肩膀、雙手和球拍不交叉，以及對手的手腕和脖子。加上 `LOOK=1` 會顯示最差的地方 | `node test/pro.mjs [serveR\|serveL\|rallyA\|rallyB\|foe]` |

</details>

<details>
<summary><b>你的發球</b></summary>

| 檢查內容 | 指令 |
|---|---|
| 發球由你的手控制，也可能揮空 | `node test/servehand.mjs` |
| 發球方向跟著手的方向 | `node test/serveway.mjs` |
| 發球前擺好球拍 | `node test/servelay.mjs` |
| 發球前用 WASD 移動 | `node test/servewalk.mjs` |
| 像真人一樣先引拍再發球 | `node test/humanserve.mjs` |
| 發球的揮拍 | `node test/serveswing.mjs` |
| 發球時持續揮過球，幀率不穩時也一樣 | `node test/servesmooth.mjs` |
| 斜著推的發球 | `node test/serveangle.mjs` |
| 橫向揮過的發球 | `node test/servesweep.mjs` |
| 發球手臂的關節 | `node test/servearm.mjs` |
| 發球時看到的畫面 | `node test/serveview.mjs` |
| 發球時球拍留在畫面內 | `node test/serveseen.mjs` |
| 發球時機 | `node test/serverisk.mjs` |
| 發球高度 | `node test/serves.mjs` |
| 沒有對手的發球練習 | `node test/solo.mjs` |

</details>

<details>
<summary><b>來球、旋轉和聲音</b></summary>

| 檢查內容 | 指令 |
|---|---|
| 高球、快球和側旋發球 | `node test/swings.mjs` |
| 高球在你推滑鼠時擊出 | `node test/highball.mjs` |
| 高球時側過身 | `node test/sideon.mjs` |
| 短球時上身探到球桌上方 | `node test/short.mjs` |
| 遠台球、高吊球和特技球 | `node test/longshots.mjs`<br>`node test/faraway.mjs`<br>`node test/tricks.mjs` |
| 強烈旋轉，以及每次擊球只有一個聲音 | `node test/heavy.mjs` |
| 推得更用力，球不會明顯變弱；擊球後的提示正確 | `node test/harder.mjs` |
| 各種打法都打得出來，以及擊球時的 W 和 S | `node test/strokes.mjs` |
| 霸王擰的動作和球質 | `node test/banana.mjs` |
| 早打偏斜線、晚打偏直線；拉拍再揮更快；顯示「正中」的球不會失誤 | `node test/timing.mjs` |
| 正手和反手一樣容易碰到球 | `node test/forehand.mjs` |
| 揮拍是繞著身體的弧線、球打在拍面中間，而不是把手伸出去碰球 | `node test/round.mjs` |
| 手臂的樣子像真人、視角跟著揮拍移動、高球在身體前方擊球 | `node test/ownarm.mjs` |
| 旋轉和你看到的揮拍一致 | `node test/seenspin.mjs` |
| 可以選的來球，以及慢動作揮拍 | `node test/feeds.mjs` |
| 招式示範，以及畫面上的滑鼠 | `node test/moves.mjs` |
| 聲音，也能輸出成 wav 檔 | `node test/sound.test.mjs <資料夾>` |

</details>

<details>
<summary><b>機器人和難度</b></summary>

| 檢查內容 | 指令 |
|---|---|
| 機器人打的是真正的球路，手臂動作也是人做得到的 | `node test/bots.mjs` |
| 每個機器人的打法、特技球和失誤 | `node test/variety.mjs 5 expert casual` |
| 機器人的步法 | `node test/walking.mjs 5 6 60` |
| 動作流暢 | `node test/motion.mjs 5 4` |
| 球拍碰到球，以及正反手切換 | `node test/contact.mjs casual 5 expert 60` |
| 不該有的失誤 | `node test/mistakes.mjs 5 expert casual 300` |
| 動作粗糙時，球沒打上桌的比例 | `node test/wild.mjs 5 standard 2 200` |
| 對手會跳舞、有反應和小動作；手腳不拉長、不滑步、不跳動，擊球前一定停下，而且比賽過程和沒有這些動作時完全相同 | `node test/lively.mjs` |
| 「觀看比賽」的鏡頭 | `node test/spectate.mjs` |
| 難度模擬 | `sh test/all.sh 150` |

</details>

## 授權

- **遊戲：** [PolyForm Noncommercial 1.0.0](LICENSE.md)。只要不是商業用途，都可以使用、修改和分享。
- **[three.js](https://threejs.org)**（包含在網頁裡）：MIT 授權。
- **擊球錄音：** [Pixabay 內容授權](https://pixabay.com/service/license-summary/)。

中文翻譯僅供參考，授權內容以英文原文為準。
