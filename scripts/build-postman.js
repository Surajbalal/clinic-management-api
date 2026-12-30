import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function request(
  name,
  method,
  url,
  { body, auth = true, formdata, test } = {},
) {
  const item = {
    name,
    request: {
      method,
      header: [],
      url,
    },
  };

  if (auth) {
    item.request.auth = {
      type: "bearer",
      bearer: [{ key: "token", value: "{{accessToken}}", type: "string" }],
    };
  }

  if (body) {
    item.request.header.push({
      key: "Content-Type",
      value: "application/json",
    });
    item.request.body = { mode: "raw", raw: JSON.stringify(body, null, 2) };
  }

  if (formdata) {
    item.request.body = { mode: "formdata", formdata };
  }

  if (test) {
    item.event = [
      {
        listen: "test",
        script: { type: "text/javascript", exec: test },
      },
    ];
  }

  return item;
}

const saveTokens = [
  "const store = pm.environment.name ? pm.environment : pm.collectionVariables;",
  "const json = pm.response.json();",
  "if (json.data && json.data.accessToken) {",
  "  store.set('accessToken', json.data.accessToken);",
  "}",
  "if (json.data && json.data.refreshToken) {",
  "  store.set('refreshToken', json.data.refreshToken);",
  "}",
];

const clearTokens = [
  "const store = pm.environment.name ? pm.environment : pm.collectionVariables;",
  "if (pm.response.code === 200) {",
  "  store.set('accessToken', '');",
  "  store.set('refreshToken', '');",
  "}",
];

const collection = {
  info: {
    name: "Clinic Management API",
    description:
      "Requests for the clinic management API. Register or log in first so the collection stores accessToken and refreshToken automatically.",
    schema:
      "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  },
  variable: [
    { key: "baseUrl", value: "http://localhost:3000" },
    { key: "accessToken", value: "" },
    { key: "refreshToken", value: "" },
    { key: "doctorId", value: "1" },
    { key: "patientId", value: "2" },
    { key: "appointmentId", value: "1" },
    { key: "noteId", value: "1" },
    { key: "reportId", value: "1" },
  ],
  item: [
    {
      name: "Health Check",
      request: {
        method: "GET",
        auth: { type: "noauth" },
        header: [],
        url: "{{baseUrl}}/api/health",
      },
    },
    {
      name: "Auth",
      item: [
        request("Register doctor", "POST", "{{baseUrl}}/api/auth/register", {
          auth: false,
          body: {
            name: "Dr Meera Shah",
            email: "meera@example.com",
            password: "password1",
            role: "DOCTOR",
            specialization: "Cardiology",
          },
          test: saveTokens,
        }),
        request("Register patient", "POST", "{{baseUrl}}/api/auth/register", {
          auth: false,
          body: {
            name: "Asha Verma",
            email: "asha@example.com",
            password: "password1",
            role: "PATIENT",
          },
          test: saveTokens,
        }),
        request("Login patient", "POST", "{{baseUrl}}/api/auth/login", {
          auth: false,
          body: { email: "asha@example.com", password: "password1" },
          test: saveTokens,
        }),
        request("Login doctor", "POST", "{{baseUrl}}/api/auth/login", {
          auth: false,
          body: { email: "meera@example.com", password: "password1" },
          test: saveTokens,
        }),
        request("Refresh token", "POST", "{{baseUrl}}/api/auth/refresh", {
          auth: false,
          body: { refreshToken: "{{refreshToken}}" },
          test: saveTokens,
        }),
        request("Logout", "POST", "{{baseUrl}}/api/auth/logout", {
          auth: false,
          body: { refreshToken: "{{refreshToken}}" },
          test: clearTokens,
        }),
      ],
    },
    {
      name: "Doctors and patients",
      item: [
        request(
          "Search doctors",
          "GET",
          "{{baseUrl}}/api/doctors?specialization=Cardiology",
        ),
        request("View my profile", "GET", "{{baseUrl}}/api/patients/me"),
        request("Update my profile", "PUT", "{{baseUrl}}/api/patients/me", {
          body: {
            dateOfBirth: "1998-04-12",
            bloodGroup: "O+",
            allergies: "Penicillin",
          },
        }),
        request(
          "Doctor views patient profile",
          "GET",
          "{{baseUrl}}/api/patients/{{patientId}}",
        ),
      ],
    },
    {
      name: "Appointments",
      item: [
        request("Request appointment", "POST", "{{baseUrl}}/api/appointments", {
          body: {
            doctorId: "{{doctorId}}",
            appointmentDate: "2026-12-30",
            reason: "Chest pain follow-up",
          },
          test: [
            "const store = pm.environment.name ? pm.environment : pm.collectionVariables;",
            "const json = pm.response.json();",
            "if (json.data && json.data.id) {",
            "  store.set('appointmentId', String(json.data.id));",
            "  store.set('patientId', String(json.data.patientId));",
            "  store.set('doctorId', String(json.data.doctorId));",
            "}",
          ],
        }),
        request("List my appointments", "GET", "{{baseUrl}}/api/appointments"),
        request(
          "Accept appointment",
          "PATCH",
          "{{baseUrl}}/api/appointments/{{appointmentId}}/status",
          {
            body: { status: "ACCEPTED" },
          },
        ),
        request(
          "Reject appointment",
          "PATCH",
          "{{baseUrl}}/api/appointments/{{appointmentId}}/status",
          {
            body: { status: "REJECTED" },
          },
        ),
        request(
          "Complete appointment",
          "PATCH",
          "{{baseUrl}}/api/appointments/{{appointmentId}}/status",
          {
            body: { status: "COMPLETED" },
          },
        ),
      ],
    },
    {
      name: "Notes",
      item: [
        request(
          "Add doctor note",
          "POST",
          "{{baseUrl}}/api/appointments/{{appointmentId}}/notes",
          {
            body: {
              content: "Blood pressure is stable. Continue current medication.",
            },
            test: [
              "const store = pm.environment.name ? pm.environment : pm.collectionVariables;",
              "const json = pm.response.json();",
              "if (json.data && json.data.id) {",
              "  store.set('noteId', String(json.data.id));",
              "}",
            ],
          },
        ),
        request(
          "Read notes",
          "GET",
          "{{baseUrl}}/api/appointments/{{appointmentId}}/notes",
        ),
        request("Edit note", "PATCH", "{{baseUrl}}/api/notes/{{noteId}}", {
          body: { content: "Blood pressure remains stable." },
        }),
        request(
          "Patient cannot delete note",
          "DELETE",
          "{{baseUrl}}/api/notes/{{noteId}}",
        ),
      ],
    },
    {
      name: "Reports",
      item: [
        request("Upload report", "POST", "{{baseUrl}}/api/reports", {
          formdata: [
            { key: "title", value: "Blood test", type: "text" },
            { key: "file", type: "file", src: [] },
          ],
          test: [
            "const store = pm.environment.name ? pm.environment : pm.collectionVariables;",
            "const json = pm.response.json();",
            "if (json.data && json.data.id) {",
            "  store.set('reportId', String(json.data.id));",
            "}",
          ],
        }),
        request("List my reports", "GET", "{{baseUrl}}/api/reports"),
        request(
          "Doctor lists patient reports",
          "GET",
          "{{baseUrl}}/api/patients/{{patientId}}/reports",
        ),
        request(
          "Download report",
          "GET",
          "{{baseUrl}}/api/reports/{{reportId}}/download",
        ),
        request(
          "Delete report",
          "DELETE",
          "{{baseUrl}}/api/reports/{{reportId}}",
        ),
      ],
    },
  ],
};

const out = path.join(
  root,
  "postman",
  "Clinic-Management.postman_collection.json",
);
fs.writeFileSync(out, `${JSON.stringify(collection, null, 2)}\n`);
console.log(`Wrote ${out}`);
