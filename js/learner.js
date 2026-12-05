
import { supabase } from "./config.js";

let currentUser = null;
let currentChallenge = null;
let challenges = [];
let submissions = [];

const learnerMessage = document.getElementById("learner-message");
const challengeList = document.getElementById("challenge-list");
const submissionList = document.getElementById("submission-list");

function showMessage(message, type = "success") {
    learnerMessage.textContent = message;
    learnerMessage.className = `learner-message ${type}`;
}

function clearMessage() {
    learnerMessage.textContent = "";
    learnerMessage.className = "learner-message";
}

function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function formatDate(dateValue) {
    if (!dateValue) return "—";

    return new Date(dateValue).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function getScoreDescription(score) {
    const descriptions = {
        1: "Needs significant improvement",
        2: "Beginning to develop",
        3: "Good understanding",
        4: "Strong reasoning",
        5: "Excellent critical thinking"
    };

    return descriptions[score] || "Not yet assessed";
}

// Check whether the current user is logged in as a learner.
async function checkLearner() {
    const { data: { session }, error } = await supabase.auth.getSession();

    if (error || !session) {
        window.location.href = "login.html";
        return false;
    }

    currentUser = session.user;

    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("full_name, role")
        .eq("id", currentUser.id)
        .single();

    if (profileError || !profile || profile.role !== "learner") {
        await supabase.auth.signOut();
        window.location.href = "login.html";
        return false;
    }

    const learnerName = profile.full_name || "Learner";

    document.getElementById("learner-name").textContent = learnerName;
    document.getElementById("welcome-name").textContent = learnerName;
    document.getElementById("learner-avatar").textContent =
        learnerName.charAt(0).toUpperCase();

    return true;
}

// Load challenges published by coaches.
async function loadChallenges() {
    const { data, error } = await supabase
        .from("challenges")
        .select(`
            id,
            title,
            description,
            objective,
            question_one,
            question_two,
            question_three,
            created_at,
            status
        `)
        .eq("status", "published")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Challenge loading error:", error);
        challengeList.innerHTML =
            `<div class="learner-empty">Unable to load challenges. Please refresh.</div>`;
        showMessage("Could not load challenges. Please try again.", "error");
        return;
    }

    challenges = data || [];
    renderChallenges();
    updateStatistics();
}

// Load the current learner's submissions, including coach feedback and score.
async function loadSubmissions() {
    const { data, error } = await supabase
        .from("submissions")
        .select(`
            id,
            challenge_id,
            learner_id,
            answer_one,
            answer_two,
            answer_three,
            coach_feedback,
            thinking_score,
            submitted_at
        `)
        .eq("learner_id", currentUser.id)
        .order("submitted_at", { ascending: false });

    if (error) {
        console.error("Submission loading error:", error);
        submissionList.innerHTML = `
            <tr>
                <td colspan="4" class="learner-empty">
                    Unable to load submissions.
                </td>
            </tr>
        `;
        showMessage(
            "Could not load your submissions. Please check the database setup.",
            "error"
        );
        return;
    }

    submissions = data || [];

    renderSubmissions();
    updateStatistics();
}

// Update dashboard statistics.
function updateStatistics() {
    const completedCount = submissions.length;

    document.getElementById("available-count").textContent =
        challenges.length;

    document.getElementById("completed-count").textContent =
        completedCount;

    const scoredSubmissions = submissions.filter(
        submission =>
            submission.thinking_score !== null &&
            submission.thinking_score !== undefined
    );

    if (scoredSubmissions.length > 0) {
        const totalScore = scoredSubmissions.reduce(
            (total, submission) =>
                total + Number(submission.thinking_score),
            0
        );

        const averageScore = totalScore / scoredSubmissions.length;

        document.getElementById("progress-count").textContent =
            `${averageScore.toFixed(1)} / 5`;
    } else {
        document.getElementById("progress-count").textContent = "—";
    }
}

// Display published challenges.
function renderChallenges() {
    if (challenges.length === 0) {
        challengeList.innerHTML = `
            <div class="learner-empty">
                No challenges are available right now. Please check again later.
            </div>
        `;
        return;
    }

    const completedChallengeIds = new Set(
        submissions.map(submission => submission.challenge_id)
    );

    challengeList.innerHTML = challenges.map(challenge => {
        const isCompleted = completedChallengeIds.has(challenge.id);

        return `
            <article class="learner-challenge">
                <span class="challenge-tag">
                    ${isCompleted ? "Completed" : "Thinking Challenge"}
                </span>

                <h3>${escapeHTML(challenge.title)}</h3>

                <p>${escapeHTML(challenge.description)}</p>

                <p>
                    <strong>Objective:</strong>
                    ${escapeHTML(challenge.objective)}
                </p>

                <span class="challenge-date">
                    Published: ${formatDate(challenge.created_at)}
                </span>

                <button
                    class="learner-button ${isCompleted ? "secondary-button" : ""}"
                    data-challenge-id="${escapeHTML(challenge.id)}"
                    ${isCompleted ? "disabled" : ""}
                >
                    ${isCompleted ? "Already Submitted" : "Start Challenge →"}
                </button>
            </article>
        `;
    }).join("");

    challengeList.querySelectorAll("[data-challenge-id]").forEach(button => {
        button.addEventListener("click", () => {
            const challenge = challenges.find(
                item => String(item.id) === button.dataset.challengeId
            );

            if (challenge) {
                openChallenge(challenge);
            }
        });
    });
}

// Display submitted answers in the learner's submissions table.
function renderSubmissions() {
    if (submissions.length === 0) {
        submissionList.innerHTML = `
            <tr>
                <td colspan="4" class="learner-empty">
                    You have not submitted any challenges yet.
                </td>
            </tr>
        `;
        return;
    }

    submissionList.innerHTML = submissions.map(submission => {
        const challenge = challenges.find(
            item => item.id === submission.challenge_id
        );

        const challengeTitle = challenge
            ? challenge.title
            : "Challenge";

        const feedbackGiven = Boolean(
            submission.coach_feedback &&
            submission.coach_feedback.trim()
        );

        const statusText = feedbackGiven
            ? "Feedback received"
            : "Awaiting feedback";

        return `
            <tr>
                <td>${escapeHTML(challengeTitle)}</td>

                <td>${formatDate(submission.submitted_at)}</td>

                <td>
                    <span class="learner-status"
                        style="${
                            feedbackGiven
                                ? ""
                                : "background:#fff6e5;color:#9b6a13;"
                        }">
                        ${statusText}
                    </span>
                </td>

                <td>
                    <button
                        class="learner-button secondary-button"
                        data-submission-id="${escapeHTML(submission.id)}"
                    >
                        View My Response
                    </button>
                </td>
            </tr>
        `;
    }).join("");

    submissionList
        .querySelectorAll("[data-submission-id]")
        .forEach(button => {
            button.addEventListener("click", () => {
                const submission = submissions.find(
                    item => String(item.id) === button.dataset.submissionId
                );

                if (submission) {
                    openResponseModal(submission);
                }
            });
        });
}

// Open the challenge form.
function openChallenge(challenge) {
    currentChallenge = challenge;

    document.getElementById("modal-title").textContent =
        challenge.title;

    document.getElementById("modal-description").textContent =
        challenge.description;

    document.getElementById("modal-objective").textContent =
        `Objective: ${challenge.objective}`;

    document.getElementById("question-one-label").textContent =
        `Question 1 – Understand: ${challenge.question_one}`;

    document.getElementById("question-two-label").textContent =
        `Question 2 – Explore: ${challenge.question_two}`;

    document.getElementById("question-three-label").textContent =
        `Question 3 – Reflect: ${challenge.question_three}`;

    document.getElementById("answer-one").value = "";
    document.getElementById("answer-two").value = "";
    document.getElementById("answer-three").value = "";

    document.getElementById("challenge-modal").classList.add("open");
}

// Close the challenge form.
function closeChallenge() {
    document.getElementById("challenge-modal").classList.remove("open");
    currentChallenge = null;
}

// Submit the learner's answers.
async function submitChallenge(event) {
    event.preventDefault();

    if (!currentChallenge || !currentUser) return;

    const submitButton = document.getElementById("submit-challenge");

    const answerOne = document.getElementById("answer-one").value.trim();
    const answerTwo = document.getElementById("answer-two").value.trim();
    const answerThree = document.getElementById("answer-three").value.trim();

    if (!answerOne || !answerTwo || !answerThree) {
        showMessage("Please answer all three questions.", "error");
        return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Submitting...";

    const { error } = await supabase
        .from("submissions")
        .insert({
            challenge_id: currentChallenge.id,
            learner_id: currentUser.id,
            answer_one: answerOne,
            answer_two: answerTwo,
            answer_three: answerThree
        });

    submitButton.disabled = false;
    submitButton.textContent = "Submit Answers →";

    if (error) {
        console.error("Submission error:", error);
        showMessage(
            "Your answers could not be submitted. Please try again.",
            "error"
        );
        return;
    }

    closeChallenge();

    showMessage(
        "Your answers have been submitted successfully! Your coach can now review them."
    );

    await loadSubmissions();
    renderChallenges();
}

// Create the learner's response and feedback popup.
function createResponseModal() {
    let modal = document.getElementById("learner-response-modal");

    if (modal) return modal;

    modal = document.createElement("div");
    modal.id = "learner-response-modal";

    modal.style.cssText = `
        display:none;
        position:fixed;
        inset:0;
        z-index:200;
        background:rgba(23,19,33,.68);
        padding:20px;
        overflow-y:auto;
    `;

    modal.innerHTML = `
        <div style="
            max-width:650px;
            margin:35px auto;
            background:white;
            border-radius:16px;
            padding:28px;
        ">
            <div style="
                display:flex;
                justify-content:space-between;
                align-items:center;
                gap:12px;
            ">
                <div>
                    <span style="
                        color:#7050c8;
                        font-size:10px;
                        font-weight:800;
                        letter-spacing:1.5px;
                    ">MY LEARNING RECORD</span>

                    <h2 id="response-modal-title"
                        style="font-size:20px;margin:8px 0;">
                        My Response
                    </h2>
                </div>

                <button id="close-response-modal"
                    type="button"
                    style="
                        border:0;
                        background:#f0ebff;
                        border-radius:8px;
                        padding:9px 13px;
                        cursor:pointer;
                    ">✕</button>
            </div>

            <div class="response-answer">
                <h3>Question 1 – Understand</h3>
                <p id="response-answer-one"></p>
            </div>

            <div class="response-answer">
                <h3>Question 2 – Explore</h3>
                <p id="response-answer-two"></p>
            </div>

            <div class="response-answer">
                <h3>Question 3 – Reflect</h3>
                <p id="response-answer-three"></p>
            </div>

            <div style="
                background:#f8f5ff;
                border:1px solid #e8e0fa;
                border-radius:12px;
                padding:18px;
                margin-top:22px;
            ">
                <h3 style="
                    color:#7050c8;
                    font-size:15px;
                    margin:0 0 12px;
                ">Coach Feedback</h3>

                <p id="response-feedback"
                    style="
                        font-size:13px;
                        line-height:1.8;
                        color:#514a60;
                        white-space:pre-wrap;
                        margin:0;
                    "></p>
            </div>

            <div style="
                background:#fff9ed;
                border:1px solid #f2e6c9;
                border-radius:12px;
                padding:18px;
                margin-top:15px;
            ">
                <h3 style="
                    color:#8b641d;
                    font-size:15px;
                    margin:0 0 10px;
                ">Your Thinking Score</h3>

                <div id="response-score"
                    style="
                        font-size:28px;
                        font-weight:800;
                        color:#7050c8;
                    ">Not assessed yet</div>

                <p id="response-score-description"
                    style="
                        font-size:12px;
                        color:#777084;
                        margin:8px 0 0;
                    "></p>

                <p style="
                    font-size:10px;
                    color:#9992a8;
                    margin:12px 0 0;
                ">
                    This score is your coach's assessment of this submission.
                </p>
            </div>
        </div>
    `;

    const style = document.createElement("style");

    style.textContent = `
        #learner-response-modal .response-answer {
            border-bottom:1px solid #eeeaf3;
            padding:14px 0;
        }

        #learner-response-modal .response-answer h3 {
            font-size:13px;
            margin:0 0 8px;
            color:#302747;
        }

        #learner-response-modal .response-answer p {
            font-size:12px;
            line-height:1.8;
            color:#777084;
            white-space:pre-wrap;
            margin:0;
        }

        @media(max-width:550px) {
            #learner-response-modal > div {
                padding:20px !important;
            }
        }
    `;

    document.head.appendChild(style);
    document.body.appendChild(modal);

    document.getElementById("close-response-modal")
        .addEventListener("click", closeResponseModal);

    modal.addEventListener("click", event => {
        if (event.target === modal) {
            closeResponseModal();
        }
    });

    return modal;
}

// Open the learner's submitted answers and coach feedback.
function openResponseModal(submission) {
    const modal = createResponseModal();

    const challenge = challenges.find(
        item => item.id === submission.challenge_id
    );

    document.getElementById("response-modal-title").textContent =
        challenge ? challenge.title : "My Response";

    document.getElementById("response-answer-one").textContent =
        submission.answer_one || "No answer available.";

    document.getElementById("response-answer-two").textContent =
        submission.answer_two || "No answer available.";

    document.getElementById("response-answer-three").textContent =
        submission.answer_three || "No answer available.";

    document.getElementById("response-feedback").textContent =
        submission.coach_feedback?.trim() ||
        "Your coach has not provided feedback yet. Please check again later.";

    const scoreElement = document.getElementById("response-score");
    const descriptionElement = document.getElementById(
        "response-score-description"
    );

    if (
        submission.thinking_score !== null &&
        submission.thinking_score !== undefined
    ) {
        const score = Number(submission.thinking_score);

        scoreElement.textContent = `${score} / 5`;
        descriptionElement.textContent = getScoreDescription(score);
    } else {
        scoreElement.textContent = "Not assessed yet";
        descriptionElement.textContent =
            "Your coach has not assigned a thinking score yet.";
    }

    modal.style.display = "block";
}

// Close the learner's response popup.
function closeResponseModal() {
    const modal = document.getElementById("learner-response-modal");

    if (modal) {
        modal.style.display = "none";
    }
}

// Refresh dashboard data.
async function refreshDashboard() {
    clearMessage();

    await Promise.all([
        loadChallenges(),
        loadSubmissions()
    ]);

    renderChallenges();
    renderSubmissions();
    updateStatistics();
}

// Event listeners.
document.getElementById("challenge-response-form")
    .addEventListener("submit", submitChallenge);

document.getElementById("modal-close")
    .addEventListener("click", closeChallenge);

document.getElementById("cancel-challenge")
    .addEventListener("click", closeChallenge);

document.getElementById("challenge-modal")
    .addEventListener("click", event => {
        if (event.target.id === "challenge-modal") {
            closeChallenge();
        }
    });

document.getElementById("refresh-button")
    .addEventListener("click", refreshDashboard);

document.getElementById("logout-button")
    .addEventListener("click", async () => {
        await supabase.auth.signOut();
        window.location.href = "login.html";
    });

// Start the learner dashboard.
async function initializeDashboard() {
    const isLearner = await checkLearner();

    if (!isLearner) return;

    createResponseModal();

    await refreshDashboard();
}

initializeDashboard();
