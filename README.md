# Smart Queue Token Management System

## 📌 Project Overview

The Smart Queue Token Management System is an IoT-based web application designed to automate queue management in hospitals, banks, government offices, colleges, and service centers. The system reduces waiting time, eliminates long physical queues, and provides a modern digital token management experience.

The project integrates an ESP32 microcontroller with a Node.js server and a responsive web application to generate, manage, and display queue tokens in real time.

---

## 🚀 Features

* Generate queue tokens instantly
* Real-time queue updates using Socket.IO
* Beautiful and responsive user interface
* Admin dashboard for queue management
* Live display screen
* Queue history
* Queue settings
* ESP32 hardware integration
* Push button token generation
* OLED display support
* Buzzer notification
* Real-time synchronization
* Mobile-friendly design

---

## 🛠️ Technologies Used

### Frontend

* HTML5
* CSS3
* JavaScript
* Bootstrap 5
* GSAP Animations
* Chart.js
* AOS Animation Library

### Backend

* Node.js
* Express.js
* Socket.IO

### Hardware

* ESP32 Development Board
* OLED Display (I2C)
* Push Button
* Active Buzzer
* Breadboard
* Jumper Wires

---

## 📂 Project Structure

```
Smart Queue Token Management System
│
├── public
│   ├── css
│   ├── js
│   ├── index.html
│   ├── admin.html
│   ├── display.html
│   ├── queue.html
│   ├── history.html
│   └── settings.html
│
├── server.js
├── package.json
├── queue.json
└── README.md
```

---

## ⚙️ Installation

Clone the repository

```
git clone https://github.com/prapultikota737-beep/smart-queue-token-management-system.git
```

Install dependencies

```
npm install
```

Start the server

```
npm start
```

Open

```
http://localhost:3000
```

---

## 🔌 Hardware Connections

| ESP32   | Component     |
| ------- | ------------- |
| GPIO 4  | Push Button   |
| GPIO 21 | OLED SDA      |
| GPIO 22 | OLED SCL      |
| GPIO 25 | Active Buzzer |
| 3.3V    | OLED VCC      |
| GND     | Common Ground |

---

## 📷 Screens

* Home Page
* Admin Dashboard
* Display Screen
* Queue Management
* History
* Settings
  
---

## 🎯 Future Scope

* QR Code based token generation
* SMS and Email Notifications
* AI-based waiting time prediction
* Multi-counter support
* Cloud Database Integration
* Mobile Application
* Face Recognition
* Voice Announcement System

---

## 📄 License

This project is developed for educational purposes as part of an engineering mini project.

---

## ⭐ If you like this project

Please give this repository a star.

---

## Devolped by..##
PRAPUL RAJAKUMAR TIKOTA 
STUDENT FIRST YEAR AT REVA UNIVERSITY 
PERSUING BTECH IN ARTIFICIAL INTELLIGENCE
AND DATA SCIENCE...
