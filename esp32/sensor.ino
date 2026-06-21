#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

const char* ssid = "Salih";
const char* password = ""; // ⬅️ حط باسورد الشبكة
const char* serverUrl = "http://10.195.74.165:3000/api/reading";

const int SOIL_PIN = 35;
const int TDS_PIN = 34;

int dryValue = 2920;
int wetValue = 2580;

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
  return tdsValue;
}

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);

  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\n✅ متصل!");
}

void loop() {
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
