# Winter Craft Tree API 사양서

프론트엔드([js/api.js](js/api.js), [js/app.js](js/app.js))가 기대하는 백엔드 REST API 인터페이스 사양입니다. 현재는 `js/api.js`의 `API_CONFIG.USE_MOCK_API = true` 상태에서 `sessionStorage` / `localStorage` 기반 Mock으로 동작하며, 아래 사양대로 서버를 구현하면 `USE_MOCK_API = false` 전환만으로 연동할 수 있습니다.

---

## 1. 공통 규약

- **Base URL 예시**: `https://api.example.com/v1` (`js/api.js`의 `API_CONFIG.API_BASE_URL`)
- **인증 방식**: `Authorization: Bearer <access_token>` 헤더 (또는 `SameSite` HttpOnly 세션 쿠키)
- **요청/응답 포맷**: `application/json; charset=utf-8`
- **날짜 포맷**: ISO-8601 UTC 문자열 (예: `2026-12-14T05:30:00.000Z`)

### 공통 에러 응답 형식

```json
{
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "아이디 또는 비밀번호가 올바르지 않습니다."
  }
}
```

| HTTP 상태 코드 | 의미 |
| --- | --- |
| `400 Bad Request` | 필수 값 누락, 빈 상자 전송, 슬롯(27칸) 초과 등 유효성 오류 |
| `401 Unauthorized` | 미인증 또는 토큰 만료 |
| `403 Forbidden` | 본인 소유가 아닌 선물 수정/읽음 처리 시도 |
| `404 Not Found` | 대상 유저 또는 선물을 찾을 수 없음 |
| `413 Payload Too Large` | 첨부 이미지/오디오 용량 초과 |

---

## 2. 데이터 모델

### User

```json
{
  "id": "steve",
  "username": "steve",
  "displayName": "스티브 (Steve)",
  "role": "USER"
}
```

### Gift

선물은 **`(senderId, recipientId)` 조합당 1건만 존재**하며, 이미 보낸 대상에게 다시 전송할 경우 수정(Upsert)됩니다.

```json
{
  "id": "gift_1734154200000_ab12",
  "senderId": "steve",
  "senderName": "스티브 (Steve)",
  "recipientId": "admin",
  "recipientName": "산타 관리자",
  "messages": [
    {
      "id": "msg_1",
      "text": "메리 크리스마스! 따뜻한 연말 보내세요."
    }
  ],
  "items": [
    {
      "itemId": "minecraft:diamond",
      "count": 12
    }
  ],
  "images": [
    {
      "id": "img_1",
      "dataUrl": "https://cdn.example.com/uploads/tree.png",
      "name": "tree.png"
    }
  ],
  "audios": [
    {
      "id": "aud_1",
      "dataUrl": "https://cdn.example.com/uploads/voice.webm",
      "name": "voice.webm"
    }
  ],
  "createdAt": "2026-12-14T05:00:00.000Z",
  "updatedAt": "2026-12-14T05:10:00.000Z",
  "isRead": false
}
```

### 필드 제약 사항

| 필드 | 타입 | 제약 |
| --- | --- | --- |
| `messages` | `Array<{ id: string, text: string }>` | `text` 최대 500자 |
| `items` | `Array<{ itemId: string, count: number }>` | `itemId`는 `minecraft:<slug>` 형식, `count`는 `1` ~ 아이템 `maxStack`(보통 1, 16, 64) |
| `images` | `Array<{ id: string, dataUrl: string, name: string }>` | 이미지 URL 또는 Data URL |
| `audios` | `Array<{ id: string, dataUrl: string, name: string }>` | 오디오 URL 또는 Data URL |
| 상자 전체 슬롯 수 | `messages.length + items.length + images.length + audios.length` | 최소 `1`개 이상, 최대 `27`개 (`3 × 9` 상자) |

---

## 3. 엔드포인트 명세

### 3.1 로그인 — `POST /auth/login`

* **대응 메서드**: `ChristmasApi.login(username, password)`

**Request Body**
```json
{
  "username": "admin",
  "password": "1234"
}
```

**Response (`200 OK`)**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "admin",
    "username": "admin",
    "displayName": "산타 관리자",
    "role": "ADMIN"
  }
}
```

---

### 3.2 로그아웃 — `POST /auth/logout` *(선택)*

* **대응 메서드**: `ChristmasApi.logout()`
* 서버 세션을 사용하거나 리프레시 토큰을 무효화해야 할 경우 구현합니다.

**Response (`204 No Content`)**

---

### 3.3 유저 목록 조회 — `GET /users`

* **대응 메서드**: `ChristmasApi.getUsers()`
* **Headers**: `Authorization: Bearer <token>`

**Response (`200 OK`)**
```json
[
  {
    "id": "admin",
    "username": "admin",
    "displayName": "산타 관리자",
    "role": "ADMIN"
  },
  {
    "id": "steve",
    "username": "steve",
    "displayName": "스티브 (Steve)",
    "role": "USER"
  }
]
```

---

### 3.4 선물 전송 및 수정 (Upsert) — `PUT /gifts`

* **대응 메서드**: `ChristmasApi.sendGift(payload)`
* **Headers**: `Authorization: Bearer <token>`
* **동작 규칙**:
  - `senderId`는 인증 토큰에서 추출합니다(클라이언트 위변조 방지).
  - `(senderId, recipientId)`에 해당하는 기존 선물이 없으면 새로 생성하고 `_wasUpdated: false`(또는 `201 Created`)를 반환합니다.
  - 이미 존재하면 `messages`, `items`, `images`, `audios`, `updatedAt`을 덮어쓰고 `isRead`를 `false`로 초기화한 뒤 `_wasUpdated: true`(또는 `200 OK`)를 반환합니다.
  - 네 배열의 합계 개수가 `0`이거나 `27`을 초과하면 `400 Bad Request`를 반환합니다.

**Request Body**
```json
{
  "recipientId": "steve",
  "messages": [
    { "id": "msg_1734154200000_a1b2", "text": "메리 크리스마스!" }
  ],
  "items": [
    { "itemId": "minecraft:diamond", "count": 12 },
    { "itemId": "minecraft:cake", "count": 1 }
  ],
  "images": [
    { "id": "img_1734154200000_c3d4", "dataUrl": "...", "name": "card.png" }
  ],
  "audios": [
    { "id": "aud_1734154200000_e5f6", "dataUrl": "...", "name": "voice.webm" }
  ]
}
```

**Response (`200 OK` 또는 `201 Created`)**
```json
{
  "id": "gift_1734154200000_ab12",
  "senderId": "admin",
  "senderName": "산타 관리자",
  "recipientId": "steve",
  "recipientName": "스티브 (Steve)",
  "messages": [ ... ],
  "items": [ ... ],
  "images": [ ... ],
  "audios": [ ... ],
  "createdAt": "2026-12-14T05:10:00.000Z",
  "updatedAt": "2026-12-14T05:10:00.000Z",
  "isRead": false,
  "_wasUpdated": false
}
```

---

### 3.5 내가 보낸 선물 목록 조회 — `GET /gifts/sent`

* **대응 메서드**: `ChristmasApi.fetchSentGifts()`
* **Headers**: `Authorization: Bearer <token>`
* **용도**: 선물 보내기 화면에서 이미 보낸 유저에게 `수정` 배지를 표시하고, 클릭 시 기존 선물 내용을 상자에 불러오는 데 사용됩니다.

**Response (`200 OK`)**: `Gift[]`

---

### 3.6 내게 도착한 선물 목록 조회 — `GET /gifts/received`

* **대응 메서드**: `ChristmasApi.fetchReceivedGifts()`
* **Headers**: `Authorization: Bearer <token>`
* **용도**: 메인 화면의 미확인 선물 배지(`isRead === false` 개수) 및 받은 선물함의 4×n 유저 목록, 순차 카드 팝업, 3×9 상자 UI 표시에 사용됩니다.

**Response (`200 OK`)**: `Gift[]`

---

### 3.7 선물 읽음 처리 — `PATCH /gifts/{giftId}/read`

* **대응 메서드**: `ChristmasApi.markGiftAsRead(giftId)`
* **Headers**: `Authorization: Bearer <token>`
* **동작 규칙**: 요청 유저가 해당 선물의 `recipientId`와 일치할 때만 `isRead = true`로 갱신합니다.

**Response (`200 OK` 또는 `204 No Content`)**
```json
{
  "id": "gift_1734154200000_ab12",
  "isRead": true
}
```

---

## 4. 파일 업로드 분리 권장 (실제 서비스 전환 시)

현재 Mock 모드에서는 이미지와 오디오를 Base64 `dataUrl` 문자열로 전송·저장합니다. 실제 서버 운영 시 JSON 요청 크기와 DB 용량을 줄이려면 아래 엔드포인트를 추가하는 구성을 권장합니다.

### 미디어 업로드 — `POST /uploads` *(권장 확장)*

- **Content-Type**: `multipart/form-data` (`file` 필드) 또는 S3/R2 Presigned URL 발급
- **제한**: 이미지 `image/*` (예: 5MB 이하), 오디오 `audio/*` (예: 10MB 이하)
- **Response (`201 Created`)**:
  ```json
  {
    "url": "https://cdn.example.com/uploads/2026/12/abc123.png",
    "name": "photo.png",
    "mimeType": "image/png",
    "size": 248192
  }
  ```
- 업로드 후 반환된 `url`을 `Gift.images[].dataUrl` 및 `Gift.audios[].dataUrl`에 담아 `PUT /gifts`로 전달하면 `app.js`의 `<img src>` 및 `new Audio(src)` 코드 수정 없이 그대로 동작합니다.

---

## 5. `js/api.js` 실서버 전환 시 체크리스트

1. `js/api.js`의 `API_CONFIG.USE_MOCK_API`를 `false`로 변경하고 `API_CONFIG.API_BASE_URL`을 실제 서버 주소로 설정합니다.
2. 현재 `js/api.js`의 비Mock `fetch` 호출부(`/users`, `/gifts`, `/gifts/sent`, `/gifts/received`, `/gifts/{id}/read`)에는 `Authorization` 헤더가 아직 붙어 있지 않으므로, `sessionStorage`의 토큰을 읽어 `Authorization: Bearer ${token}` 헤더를 포함하는 공통 `authHeaders()` 헬퍼를 추가합니다.
3. 프론트엔드와 API 서버 도메인이 다를 경우 백엔드에 CORS(`Access-Control-Allow-Origin`, `Authorization` 헤더 및 `PUT`/`PATCH` 메서드 허용) 설정을 추가합니다.
