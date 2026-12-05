
# MindBridge – Coaching Without a Conversation

## Deployed live project link:
https://mindbridge-red.vercel.app/

## MindBridge Video Demo
https://drive.google.com/file/d/1bzjeZZtHgh7jp01tzWeEdDJh_KKWDz8P/view?usp=sharing

## MindBridge Page Write up Document:
https://drive.google.com/file/d/13moQoHxKxvFEa2CQrHOZmcdoGXcNz6r1/view?usp=sharing

## Project Overview
MindBridge is a web-based coaching platform that connects coaches and learners without requiring direct conversations.

Coaches create structured thinking challenges, learners submit their answers independently, and coaches provide written feedback and thinking scores.

## Problem Statement
Traditional coaching often depends on direct conversations and scheduled sessions. MindBridge provides an asynchronous alternative where learners can complete challenges at their own pace and receive feedback from coaches.

## Key Features

### Coach
- Coach registration and login
- Create and publish thinking challenges
- View learner submissions
- Review learner answers
- Provide written feedback
- Assign thinking scores from 1 to 5

### Learner
- Learner registration and login
- View available challenges
- Answer structured questions
- Submit responses
- View coach feedback
- Track average thinking scores

## Technologies Used
- HTML5
- CSS3
- JavaScript
- Supabase Authentication
- Supabase PostgreSQL Database
- Visual Studio Code
- Live Server


## How to Run the Project

1. Clone or download the project.
2. Open the project folder in Visual Studio Code.
3. Configure the Supabase URL and publishable key in `js/config.js`.
4. Ensure the Supabase database tables and Row Level Security policies are configured.
5. Open `login.html` using VS Code Live Server.
6. Register as a Coach or Learner.
7. Log in and use the relevant dashboard.

## How It Works

1. The coach creates a thinking challenge.
2. The learner views and answers the challenge.
3. The learner submits the answers.
4. The coach reviews the answers.
5. The coach provides written feedback and a thinking score.
6. The learner views feedback and tracks their average score.

## Project Objective
To support independent thinking and continuous improvement through structured challenges and asynchronous coaching.

## Future Enhancements
- Challenge categories and difficulty levels
- Progress charts and analytics
- More detailed coach reports
- Notifications for new challenges and feedback

