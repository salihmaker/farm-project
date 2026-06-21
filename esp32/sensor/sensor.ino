#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <WebServer.h>

const char* ssid = "Salih";
const char* password = "123456789";
const char* serverUrl = "http://10.195.74.165:3000/api/reading";

const int SOIL_PIN = 35;
const int TDS_PIN = 34;
const int PUMP_PIN = 32;
const int CLIMATE_PIN = 33;

int dryValue = 0;
int wetValue = 45;

WebServer espServer(80);

float readSoilMoisture() {
  int raw = analogRead(SOIL_PIN);
  int pct = map(raw, dryValue, wetValue, 0, 100);
  return constrain(pct, 0, 100);
}

float readTDS() {
  int raw = analogRead(TDS_PIN);
  float voltage = raw * 3.3 / 4095.0;
  float tdsValue = (133.42 * pow(voltage, 3) - 255.86 * pow(voltage, 2) + 857.39 * voltage) * 0.5;
  if (tdsValue < 0) tdsValue = 0;
  return tdsValue * 1.0; // ← غير 1.0 لعامل المعايرة
}

void handleActuate() {
  if (espServer.hasArg("plain") == false) {
    espServer.send(400, "application/json", "{\"status\":\"no data\"}");
    return;
  }

  StaticJsonDocument<200> doc;
  DeserializationError err = deserializeJson(doc, espServer.arg("plain"));

  if (err) {
    espServer.send(400, "application/json", "{\"status\":\"bad json\"}");
    return;
  }

  const char* device = doc["device"];
  const char* state = doc["state"];
  bool on = strcmp(state, "on") == 0;

  if (strcmp(device, "pump") == 0) {
    digitalWrite(PUMP_PIN, on ? HIGH : LOW);
    Serial.printf("⚡ مضخة: %s\n", on ? "تشغيل" : "إطفاء");
  } else if (strcmp(device, "climate") == 0) {
    digitalWrite(CLIMATE_PIN, on ? HIGH : LOW);
    Serial.printf("⚡ مكيف: %s\n", on ? "تشغيل" : "إطفاء");
  }

  espServer.send(200, "application/json", "{\"status\":\"ok\"}");
}

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);

  pinMode(PUMP_PIN, OUTPUT);
  pinMode(CLIMATE_PIN, OUTPUT);
  digitalWrite(PUMP_PIN, LOW);
  digitalWrite(CLIMATE_PIN, LOW);

  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.print("\n✅ IP: ");
  Serial.println(WiFi.localIP());

  espServer.on("/api/actuate", HTTP_POST, handleActuate);
  espServer.begin();
  Serial.println("🌐 سيرفر ESP32 شغال");
}

void loop() {
  espServer.handleClient();

  float moisture = readSoilMoisture();
  float tds = readTDS();
  float ec = tds / 500.0;

  HTTPClient http;
  http.begin(serverUrl);
  http.addHeader("Content-Type", "application/json");

  StaticJsonDocument<200> doc;
  doc["temp"] = "25.0";
  doc["moist"] = String(moisture, 0);
  doc["ec"] = String(ec, 2);

  String body;
  serializeJson(doc, body);
  int code = http.POST(body);

  int rawSoil = analogRead(SOIL_PIN);
  int rawTDS = analogRead(TDS_PIN);
  Serial.printf("💧 رطوبة: %.0f%% (raw=%d) | TDS: %.0f (raw=%d) | EC: %.2f | %s\n",
                moisture, rawSoil, tds, rawTDS, ec, code == 200 ? "✅" : "❌");

  http.end();
  delay(1000);
}
