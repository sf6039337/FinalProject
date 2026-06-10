# 會議拾光

一個可直接在瀏覽器使用的繁體中文會議紀錄工具，能將會議語音即時轉成文字，整理會議重點與待辦事項。

## 功能

- 使用 Chrome / Edge 的 Web Speech API 即時將語音轉為繁體中文
- 逐段時間戳與手動補充紀錄
- 會議重點、待辦事項與完成狀態
- 自動儲存在瀏覽器 localStorage
- 匯出 Markdown 會議紀錄
- 響應式桌面與手機介面

## 執行方式

在專案資料夾執行：

```powershell
python -m http.server 8000
```

接著使用 Chrome 或 Edge 開啟：

```text
http://localhost:8000
```

按下「開始記錄」並允許麥克風權限即可使用。

## 專題簡報

Repository 內附有 `會議拾光.pptx`，包含 11 頁、約 15 分鐘的專題成果報告。

## 技術

- HTML
- CSS
- JavaScript
- Web Speech API
- localStorage
- Blob API

## 隱私

會議資料保存在目前瀏覽器的 localStorage。語音辨識服務的實際處理方式取決於所使用的瀏覽器。
