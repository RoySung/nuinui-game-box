# NuiNui Game Box

[![NuiNui Game Box 首頁風格封面，左側是顯示 Football Save 的掌機，右側排列三款遊戲卡帶](docs/readme-cover.webp)](https://nuinui-game-box.roysunghan.workers.dev/)

NuiNui 的瀏覽器小遊戲合集。當一回足球守門員，跳過手繪海島的水道，或沿著 3D 海岸跑道收集鮪魚。

**[前往遊戲首頁](https://nuinui-game-box.roysunghan.workers.dev/)**，點選右側的遊戲卡帶即可開玩。也可以在掌機上按 **SELECT** 或鍵盤左右鍵切換卡帶，再按 **START**。

## 遊戲介紹

### Football Save｜貓咪足球守門

橘貓射門，黑貓守門。等球飛進畫面下方的撲救區，再點擊或輕觸足球。球速會逐漸加快，挑戰在時間結束前撲救最多球。

[立即遊玩 Football Save](https://nuinui-game-box.roysunghan.workers.dev/games/football-save-game/)

### NuiNui Run｜貓貓海島跑酷

跟著 NuiNui 跑過手繪海島。按空白鍵或輕點畫面跳過水道和石頭，途中可以撿起零食袋短暫加速。每局以跑出的距離為目標。

[立即遊玩 NuiNui Run](https://nuinui-game-box.roysunghan.workers.dev/games/nuinui-run/)

### NuiNui Run 3D｜貓貓海岸跑酷

沿著海岸換道，在三條跑道間收集鮪魚。用左右方向鍵或左右滑動換道，向上跳過漂流木，向下蹲低穿過橫桿。鮪魚會讓 NuiNui 跑得更快，撞到障礙時會掉落手上的鮪魚。

[立即遊玩 NuiNui Run 3D](https://nuinui-game-box.roysunghan.workers.dev/games/nuinui-run-3d/)

## 排行榜

三款遊戲各有自己的前 10 名排行榜。在遊戲內查看成績，或用暱稱登錄自己的紀錄。

## 本機開發

使用 Node.js 22.12+（22.x）或 24 LTS，在專案根目錄執行 `npm ci` 和 `npm run dev`，然後開啟 `http://localhost:5173/`。使用 `npm run build` 將首頁與遊戲建置到 `dist/`。

單獨開發遊戲時，執行 `npm run dev --workspace <套件名稱>`。各遊戲的套件名稱與開發說明如下。

| 套件名稱 | 開發說明 |
| --- | --- |
| `football-game` | [Football Save](games/football-save-game/README.md) |
| `nuinui-run` | [NuiNui Run](games/nuinui-run/README.md) |
| `nuinui-run-3d` | [NuiNui Run 3D](games/nuinui-run-3d/README.md) |

### Firestore 排行榜部署

1. 在 Firebase Console 建立 Cloud Firestore 資料庫，並在 **Authentication → Sign-in method** 啟用 **Anonymous**。
2. 將 `games/football-save-game/.env.example` 複製為同一目錄下的 `.env.local`，填入該 Firebase 專案的 Web App 設定。
3. 在專案根目錄執行 `firebase deploy --project <project-id> --only firestore:rules,firestore:indexes`。確認三個遊戲集合的索引已啟用後，再建置並部署網站。

部署會使用根目錄的 [Firestore 規則](firestore.rules)與[索引](firestore.indexes.json)。如果 Firebase 專案也服務其他應用，請將三款遊戲的設定合併到該專案既有的規則與索引。
