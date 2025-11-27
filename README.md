**PrintifAI**, yapay zeka ile otomatik tasarım oluşturan ve Printify entegrasyonu ile ürünlerinizi satışa hazır hale getiren print-on-demand platformudur.

## özellikler

### AI Destekli Tasarım Pipeline
- **Görsel Analizi**: Yüklenen görselleri analiz eder
- **Akıllı Prompt Üretimi**: Analizden çıkan sonuçları tasarım promptlarına çevirir  
- **AI Görsel Oluşturma**: Profesyonel tasarımlar üretir
- **Otomatik Ürün Metadatası**: AI ile ürün başlığı ve SEO etiketleri oluşturur

### Güçlü Altyapı
- **Asenkron İş Yönetimi**: Redis + BullMQ ile güvenilir job queue sistemi
- **Gerçek Zamanlı Takip**: Firebase Firestore ile pipeline durumu takibi
- **Printify Entegrasyonu**: Otomatik ürün oluşturma ve mağaza yayınlama


## Hızlı Başlangıç

### Gereksinimler
- Node.js 16+ 
- Redis Server (v6+)
- Firebase Project
- Google Cloud Project (Imagen API)
- Printify API Access

### Kurulum

1. **Repository'yi klonlayın:**
```bash
git clone https://github.com/sidarpttr/printifai.git
cd printifai
```

2. **Bağımlılıkları yükleyin:**
```bash
npm install
```

3. **Environment dosyasını hazırlayın:**
```bash
cp .env.example .env
```

4. **Gerekli API anahtarlarını yapılandırın:**
```env
# Google Cloud & AI
GOOGLE_API_KEY=your_google_api_key
GOOGLE_PROJECT_ID=your_google_project_id
GOOGLE_SERVICE_ACCOUNT_KEY_PATH=./config/google-service-account.json

# Firebase
FIREBASE_PROJECT_ID=your_firebase_project_id

# Printify
PRINTIFY_API_KEY=your_printify_api_key  
PRINTIFY_SHOP_ID=your_shop_id

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=your_redis_password

# Server
PORT=5000
NODE_ENV=development
```

5. **Firebase Service Account dosyasını yerleştirin:**
```bash
cp your-service-account.json ./config/google-service-account.json
```

6. **Uygulamayı başlatın:**
```bash
# Development mode (auto-reload)
npm run dev

# Production mode  
npm start

# Background worker process
npm run worker
```

### Pipeline Dashboard Geliştirşlebilir
![PrintifAI Pipeline Dashboard](https://i.hizliresim.com/d2vrqyc.png)

---

