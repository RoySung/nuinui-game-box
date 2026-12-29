# NuiNui Game Box

以 NuiNui 為主角的小遊戲合集。每個遊戲都放在 `games/` 下，由根目錄的 npm workspaces 統一管理依賴。

## 遊戲

- [Football Save](games/football-save-game/README.md) — 足球守門遊戲，workspace 名稱為 `football-game`。匯入自 [RoySung/football-save-game](https://github.com/RoySung/football-save-game/tree/5b2bb211aa9a043d9e07b6d87eaadb2c6439677f)。
- [NuiNui Run](games/nuinui-run/README.md) — 手繪海島跑酷遊戲，workspace 名稱為 `nuinui-run`。
- [NuiNui Run 3D](games/nuinui-run-3d/README.md) — 沿海岸換道、跳躍並收集鮪魚，workspace 名稱為 `nuinui-run-3d`。

## 本機開發

使用 Node.js 22.12+（22.x）或 24 LTS，在 monorepo 根目錄執行：

```sh
npm ci
npm run dev
```

開啟終端機顯示的網址（預設為 `http://localhost:5173/`），從首頁選擇遊戲。`npm run dev` 會先建置完整網站再啟動預覽。

單獨開發遊戲時，可使用對應 workspace 的開發伺服器：

```sh
npm run dev --workspace football-game
npm run dev --workspace nuinui-run
npm run dev --workspace nuinui-run-3d
```

如需啟用全球排行榜，請依下方的 [Firestore 排行榜部署](#firestore-排行榜部署) 設定 Firebase。沒有 Firebase 設定也能遊玩。

在根目錄執行 `npm run lint` 檢查所有遊戲。`npm run build` 會將首頁和所有遊戲組裝到根目錄的 `dist/`，可直接部署到靜態主機。使用 `npm run preview` 預覽上一次的建置。

## Firestore 排行榜部署

1. 在 Firebase Console 建立 Cloud Firestore 資料庫，並在 **Authentication → Sign-in method** 啟用 **Anonymous**。
2. 將 `games/football-save-game/.env.example` 複製為同一目錄下的 `.env.local`，填入同一個 Firebase 專案的 Web App 設定。
3. 使用 Firebase CLI，在 monorepo 根目錄部署規則與索引。將 `<project-id>` 換成該專案的 ID。

   ```sh
   firebase deploy --project <project-id> --only firestore:rules,firestore:indexes
   ```

4. 在 Firebase Console 確認下列三個集合的複合索引皆已啟用，再建置並部署網站。

| 遊戲 | Firestore 集合 |
| --- | --- |
| Football Save | `leaderboard` |
| NuiNui Run | `leaderboard_nuinui_run` |
| NuiNui Run 3D | `leaderboard_nuinui_run_3d` |

根目錄的 [firebase.json](firebase.json) 會載入 [firestore.rules](firestore.rules) 與 [firestore.indexes.json](firestore.indexes.json)。三個集合使用相同的複合索引排序，先依 `score` 由高到低，再依 `timestamp` 由早到晚。公開讀取透過列表查詢，每次必須指定 1 至 10 筆的上限，且 `offset` 必須為 0 或省略。玩家登入後可新增自己的紀錄，並以更高的分數更新。

如果同一個 Firebase 專案也服務其他應用，請將三個集合的規則與索引合併到該專案既有的 Firestore 設定，保留其他應用的規則與索引，再從合併後的設定部署。

## 加入新遊戲

將專案放入 `games/<遊戲名稱>/`，在該目錄的 `package.json` 設定唯一的套件名稱及 `dev`、`build`、`lint` 指令，再到 monorepo 根目錄執行 `npm install` 更新共用的 `package-lock.json`。可用 `npm run dev --workspace <套件名稱>` 啟動指定遊戲。

在 [入口頁](portal/index.html) 加上遊戲連結，指向 `./games/<遊戲目錄>/`。首頁的角色圖取自 NuiNui Run，Football Save 的封面取自該遊戲的 `public/assets/og_image.png`。
