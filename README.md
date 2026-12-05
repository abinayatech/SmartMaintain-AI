# SmartMaintain AI – Predictive Maintenance for Smart Industries

An AI-powered predictive maintenance system that analyzes industrial machine operating data to predict potential failures, evaluate machine health risks, and support proactive maintenance decisions.

![Python](https://img.shields.io/badge/Python-3.10+-blue?logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-Backend-black?logo=flask&logoColor=white)
![React](https://img.shields.io/badge/React-Frontend-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-Language-3178C6?logo=typescript&logoColor=white)
![Machine Learning](https://img.shields.io/badge/Machine_Learning-Predictive_Maintenance-orange)
![Scikit-learn](https://img.shields.io/badge/Scikit--learn-ML-F7931E?logo=scikitlearn&logoColor=white)

## Overview

SmartMaintain AI is a machine learning-based predictive maintenance platform designed to help industries identify potential machine failures before they occur.

The system analyzes machine operating parameters and generates failure predictions, risk classifications, explainable insights, and maintenance recommendations.

It combines a machine learning pipeline, Flask backend, and interactive React dashboard.

## Key Features

- **Machine Failure Prediction** – Predict potential machine failures using operating parameters.
- **Risk Classification** – Classify machines into Low, Medium, and High risk categories.
- **Explainable AI** – Identify factors influencing machine failure predictions.
- **Maintenance Suggestions** – Provide recommendations based on machine conditions.
- **What-If Simulator** – Modify machine readings and observe changes in predicted failure probability.
- **Prediction History** – Store, search, filter, and download previous predictions.
- **Fleet Ranking** – Analyze multiple machines using CSV uploads and rank them based on predicted risk.
- **Work Order Generation** – Generate maintenance tasks with priority levels and estimated cost comparisons.

## Application Modules

The application includes the following modules:

1. Dashboard
2. Machine Prediction
3. Explainable AI
4. Maintenance Suggestions
5. Prediction History
6. What-If Simulator
7. Fleet Ranking
8. Work Orders

## Architecture

```text
       React + TypeScript
               |
               | REST API
               |
          Flask Backend
               |
        Data Processing
               |
       Machine Learning Model
               |
        Failure Prediction
               |
        Risk Classification
               |
     Explainability & Suggestions
               |
        React Dashboard
```

## Dataset

**AI4I 2020 Predictive Maintenance Dataset**

Source: UCI Machine Learning Repository.

The dataset contains 10,000 records representing industrial machine operating conditions.

### Input Features

| Feature | Description |
|---|---|
| Type | Machine quality category |
| Air Temperature | Ambient air temperature |
| Process Temperature | Machine process temperature |
| Rotational Speed | Machine speed in RPM |
| Torque | Rotational force |
| Tool Wear | Tool usage duration |

**Prediction Target:** Machine failure and possible failure type.

## Machine Learning Workflow

The project uses machine learning techniques to analyze machine operating parameters and predict potential failures.

The workflow includes:

1. Dataset loading and preprocessing.
2. Feature selection and transformation.
3. Model training and evaluation.
4. Failure prediction.
5. Risk classification.
6. Integration of prediction results with the application.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Tailwind CSS |
| Backend | Python, Flask |
| Machine Learning | Scikit-learn |
| Data Processing | Pandas, NumPy |
| Visualization | Recharts |
| Development Tools | Vite, Git, GitHub |

## Project Structure

```text
SmartMaintain-AI/
│
├── backend/             # Flask backend and API
├── data/                # Predictive maintenance dataset
├── frontend/            # Streamlit application
├── frontend-react/      # React application
├── model/               # Machine learning model files
│
├── train_model.py       # Model training pipeline
├── requirements.txt     # Python dependencies
├── README.md            # Project documentation
└── .gitignore
```

## Installation and Setup

### Prerequisites

- Python 3.10+
- Node.js 18+
- npm

### 1. Clone the Repository

```bash
git clone <repository-url>
cd SmartMaintain-AI
```

### 2. Install Backend Dependencies

```bash
pip install -r requirements.txt
```

### 3. Start the Backend

Run the Flask application using its entry-point file from the project root.

### 4. Start the Frontend

```bash
cd frontend-react
npm install
npm run dev
```

### 5. Open the Application

```text
http://localhost:5173
```

## Applications

- Industrial equipment monitoring.
- Predictive maintenance planning.
- Machine failure risk assessment.
- Maintenance prioritization.
- Industrial operational decision support.

## Future Enhancements

- Real-time IoT sensor integration.
- Remaining Useful Life (RUL) prediction.
- Advanced anomaly detection.
- Cloud-based machine monitoring.
- Automated maintenance alerts.

## Dataset Reference

AI4I 2020 Predictive Maintenance Dataset, UCI Machine Learning Repository.

## License

This project is intended for educational and research purposes. Refer to the repository's license file for usage and distribution terms.
