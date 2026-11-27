# Privacy Policy for ReadEasily

**Last Updated:** November 27, 2026

ReadEasily ("the Extension") is designed to help users preview core English vocabulary and optional brief summaries while preserving the original webpage layout. We respect your privacy and adhere to the Chrome Web Store User Data Policy, including the Limited Use requirements.

## 1. Data Processing & Local Storage

- **On-Device Text Analysis:** Webpage text extraction, NGSL basic-word filtering, keyword scoring, and local ECDICT dictionary lookups run entirely locally in your browser. Your browsing history and full webpage contents are **not** collected, logged, or sold to third parties.
- **Local Extension Storage:** Your mastered vocabulary list (`masteredWords`), extension preferences, optional LLM configuration (Base URL, Model, API Key), and 24-hour URL summary cache are stored locally using `chrome.storage.local` and `IndexedDB`.

## 2. Optional Network Requests

The Extension only makes external network requests in the following user-driven or fallback scenarios:

1. **Online Dictionary Fallback:** When a core word is not found in the built-in offline ECDICT dictionary, the Extension queries `https://api.dictionaryapi.dev` and `https://api.mymemory.translated.net` with that single word only (no webpage URLs or personal identifiers are sent).
2. **Optional AI Summary (~50 Words):** If you explicitly enable the AI Summary feature and provide your own OpenAI-compatible API endpoint and API Key, the Extension sends the article title and extracted text (truncated to 6,000 characters) directly to the endpoint you configured.
3. **Cross-Device Sync (User-Initiated):**
   - **Chrome Account Sync:** When you click sync, your mastered vocabulary list is stored in `chrome.storage.sync` via your signed-in Chrome profile.
   - **Google Drive Sync (Optional):** When configured and initiated by you, the Extension uses `chrome.identity` OAuth (`https://www.googleapis.com/auth/drive.file` scope) solely to read and update `readeasily-vocabularies.json` in your Google Drive.

## 3. Data Sharing & Retention

- We do **not** sell, rent, or transfer user data to third parties for advertising, analytics, or creditworthiness purposes.
- You can view, search, export, or delete your mastered vocabulary list and clear all cached data at any time from the Extension's **Settings** page or by uninstalling the Extension.

## 4. Contact

If you have questions about this Privacy Policy, please contact: **antiproster@gmail.com**

---

# ReadEasily 隐私政策（简体中文）

**更新日期：** 2026 年 11 月 27 日

ReadEasily（以下简称「本扩展」）用于在保留原网页阅读体验的前提下，在侧边提取核心英文生词与可选简短简介。我们严格遵守 Chrome 应用商店用户数据政策及有限使用（Limited Use）要求。

1. **本地优先处理**：网页正文提取、NGSL 基础词过滤、关键词打分与本地 ECDICT 词典查询均在浏览器本地完成。本扩展**不会**收集、上传或出售您的浏览历史与个人身份信息。
2. **本地存储数据**：已掌握词库、扩展开关、可选 LLM 接口配置及按 URL 缓存 24 小时的简介仅保存在您本地的 `chrome.storage.local` 与 `IndexedDB` 中。
3. **按需外部请求**：
   - 本地词典未收录的个别生词，会按需向 `api.dictionaryapi.dev` 与 `api.mymemory.translated.net` 查询该单词释义。
   - 仅在您主动开启并配置了 OpenAI 兼容接口与 API Key 时，才将文章标题与截取正文发送至您指定的模型接口生成简介。
   - 仅在您主动点击同步时，才会通过 `chrome.storage.sync` 或 Google Drive（`drive.file` 权限，仅读写 `readeasily-vocabularies.json`）同步已掌握词库。
4. **数据控制与删除**：您可随时在扩展设置页导出、移除或清空已掌握词库，或在卸载扩展后清除全部本地数据。
5. **联系方式**：如有隐私相关问题，请联系 **antiproster@gmail.com**。
