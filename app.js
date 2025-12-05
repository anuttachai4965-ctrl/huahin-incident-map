console.log('✅ app.js loaded');

// =============================
// 1) Leaflet: สร้างแผนที่หัวหิน
// =============================

// พิกัดกลางของอำเภอหัวหิน (approximate)
const HUA_HIN_CENTER = [12.5684, 99.9577];

// สร้าง map
const map = L.map('map').setView(HUA_HIN_CENTER, 13);

// ใช้แผนที่พื้นฐานจาก OpenStreetMap (ฟรี) :contentReference[oaicite:4]{index=4}
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

// อ้างอิง input ในฟอร์ม
const form = document.getElementById('incidentForm');
const latInput = document.getElementById('latInput');
const lngInput = document.getElementById('lngInput');

// เมื่อคลิกบนแผนที่ → ใส่ Lat/Lng ให้ในฟอร์ม
map.on('click', (e) => {
  const { lat, lng } = e.latlng;
  latInput.value = lat.toFixed(6);
  lngInput.value = lng.toFixed(6);
});

// เก็บ marker ทั้งหมดบนแผนที่
let markers = [];

function clearMarkers() {
  markers.forEach(m => m.remove());
  markers = [];
}

// =============================
// ฟังก์ชันสร้าง marker ตาม "ระดับพื้นที่"
// =============================
function createIncidentMarker(lat, lng, level) {
  // กำหนดสีตามระดับ
  let color = '#16a34a';   // เขียว = ปลอดภัย (low)

  if (level === 'high') {
    color = '#dc2626';     // แดง = พื้นที่เสี่ยง
  } else if (level === 'medium') {
    color = '#ea580c';     // ส้ม = พื้นที่เฝ้าระวัง
  }

  // ใช้ circleMarker เพื่อควบคุมสีได้ง่าย
  const marker = L.circleMarker([lat, lng], {
    radius: 8,          // ขนาดจุด
    color: color,       // สีขอบ
    weight: 2,          // ความหนาขอบ
    fillColor: color,   // สีด้านใน
    fillOpacity: 0.9    // ความทึบของวงกลม
  }).addTo(map);

  return marker;
}



// ฟังก์ชันสร้าง icon สีตามความเสี่ยง
function getMarkerIcon(level) {
  // ใช้ marker ปกติของ Leaflet แต่เปลี่ยนสีโดยประมาณ (จริง ๆ แบบนี้เรียกภาพเดิม)
  // ถ้าอยากทำ icon สี ๆ จริง ๆ ค่อยอัปเกรดทีหลังได้
  return L.icon({
    iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    iconSize: [25, 41],
    shadowSize: [41, 41]
  });
}


// =============================
// 2) Firebase + Firestore
// =============================

// เอาค่านี้มาจาก Firebase Console (section: SDK snippet CDN)
const firebaseConfig = {
  apiKey: "AIzaSyAtJIzUy-vprvelHdVqwHligpCWfL1PrjA",
  authDomain: "huahin-incident-map.firebaseapp.com",
  projectId: "huahin-incident-map",
  storageBucket: "huahin-incident-map.firebasestorage.app",
  messagingSenderId: "317104542522",
  appId: "1:317104542522:web:1843580359bd6da4abf603",
  measurementId: "G-DJX6QZYDSR"
};

// เริ่มต้น Firebase (compat style) :contentReference[oaicite:5]{index=5}
firebase.initializeApp(firebaseConfig);

// สร้างตัวแปรอ้างอิง Firestore
const db = firebase.firestore();

// =============================
// Dashboard elements
// =============================
const countTodayEl = document.getElementById('countToday');
const count7DaysEl = document.getElementById('count7Days');
const count30DaysEl = document.getElementById('count30Days');
const countHighRiskEl = document.getElementById('countHighRisk');

// =============================
// ฟังก์ชันคำนวณตัวเลข Dashboard
// =============================
function updateDashboard(incidents) {
  const now = new Date();
  const msPerDay = 24 * 60 * 60 * 1000;

  let countToday = 0;
  let count7Days = 0;
  let count30Days = 0;
  let countHighRisk = 0;

  incidents.forEach((incident) => {
    const { datetime, level } = incident;

    // แปลง string จาก input datetime-local เป็น Date
    const incidentDate = datetime ? new Date(datetime) : null;
    if (!incidentDate || isNaN(incidentDate)) return;

    const diffMs = now - incidentDate;
    const diffDays = diffMs / msPerDay;

    // เช็คว่าเป็น "วันเดียวกัน" (เทียบ yyyy-mm-dd)
    const isSameDay =
      now.toISOString().slice(0, 10) === incidentDate.toISOString().slice(0, 10);
    if (isSameDay) {
      countToday++;
    }

    // ในช่วง 7 วันล่าสุด
    if (diffDays <= 7 && diffDays >= 0) {
      count7Days++;
    }

    // ในช่วง 30 วันล่าสุด
    if (diffDays <= 30 && diffDays >= 0) {
      count30Days++;
    }

    // เหตุระดับพื้นที่เสี่ยง (แดง)
    if (level === 'high') {
      countHighRisk++;
    }
  });

  // เอาค่าที่คำนวณได้ไปแสดงบนหน้าจอ
  countTodayEl.textContent = countToday;
  count7DaysEl.textContent = count7Days;
  count30DaysEl.textContent = count30Days;
  countHighRiskEl.textContent = countHighRisk;

  console.log('📊 Dashboard updated:', {
    today: countToday,
    sevenDays: count7Days,
    thirtyDays: count30Days,
    highRisk: countHighRisk
  });
}



// =============================
// 3) ฟังก์ชันโหลด incident จาก Firestore มาขึ้นแผนที่
// =============================

// =============================
// subscribe incidents จาก Firestore
// =============================
function subscribeIncidents() {
  console.log('📡 subscribeIncidents() ถูกเรียกแล้ว');

  db.collection('incidents')
    .orderBy('datetime', 'desc')
    .onSnapshot((snapshot) => {
      console.log('🔄 Firestore snapshot size:', snapshot.size);

      clearMarkers();

      const incidents = [];

      snapshot.forEach(doc => {
        const data = doc.data();
        const { type, level, datetime, lat, lng } = data;

        incidents.push(data);

        // 👉 ใช้ฟังก์ชันใหม่ สร้างจุดสีตามระดับ
        const marker = createIncidentMarker(lat, lng, level);

        marker.bindPopup(`
          <strong>${type}</strong><br/>
          ระดับ: ${
            level === 'high' ? 'พื้นที่เสี่ยง (แดง)' :
            level === 'medium' ? 'พื้นที่เฝ้าระวัง (ส้ม)' :
            'พื้นที่ปลอดภัย (เขียว)'
          }<br/>
          เวลา: ${datetime}
        `);

        markers.push(marker);
      });

      // อัปเดต Dashboard
      updateDashboard(incidents);
    }, (error) => {
      console.error('❌ Firestore onSnapshot error:', error);
    });
}




// เรียกครั้งแรกให้เริ่ม listen ข้อมูล
subscribeIncidents();

// =============================
// 4) handle submit ฟอร์ม → เซฟลง Firestore
// =============================

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const formData = new FormData(form);
  const type = formData.get('type');
  const level = formData.get('level');
  const datetime = formData.get('datetime');
  const lat = parseFloat(formData.get('lat'));
  const lng = parseFloat(formData.get('lng'));

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    alert('กรุณากรอกพิกัดให้ถูกต้อง หรือคลิกเลือกบนแผนที่');
    return;
  }

  try {
    await db.collection('incidents').add({
      type,
      level,
      datetime,
      lat,
      lng,
      createdAt: new Date().toISOString()
    });

    alert('บันทึกเหตุเรียบร้อยแล้ว');
    form.reset();
  } catch (err) {
    console.error(err);
    alert('บันทึกไม่สำเร็จ กรุณาลองใหม่');
  }
});

subscribeIncidents();
