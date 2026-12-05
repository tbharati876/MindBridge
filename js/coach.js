
import { supabase } from "./config.js";
import { logout } from "./auth.js";

const message = document.getElementById("dashboard-message");

const challengeForm = document.getElementById("challenge-form");
const challengeList = document.getElementById("challenge-list");
const submissionList = document.getElementById("submission-list");

const answerModal = document.getElementById("answer-modal");
const feedbackForm = document.getElementById("feedback-form");

let currentUser = null;
let challenges = [];
let submissions = [];
let selectedSubmission = null;

function showMessage(text, type = "error") {
    if (!message) return;

    message.textContent = text;
    message.className = `dashboard-message ${type}`;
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

function formatDate(date) {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

async function checkCoach() {
    const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

    if (sessionError || !sessionData.session) {
        window.location.href = "login.html";
        return false;
    }

    currentUser = sessionData.session.user;

    const { data: profile, error } = await supabase
        .from("profiles")
        .select("full_name, role")
        .eq("id", currentUser.id)
        .single();

    if (error || !profile || profile.role !== "coach") {
        window.location.href = "login.html";
        return false;
    }

    document.getElementById("coach-name").textContent =
        profile.full_name || "Coach";

    return true;
}

async function loadChallenges() {
    const { data, error } = await supabase
        .from("challenges")
        .select("*")
        .eq("coach_id", currentUser.id)
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Challenge loading error:", error);
        showMessage("Unable to load challenges.");
        return;
    }

    challenges = data || [];

    renderChallenges();
    updateStats();
}

function renderChallenges() {
    if (!challenges.length) {
        challengeList.innerHTML =
            '<p class="empty-state">You have not created any challenges yet.</p>';
        return;
    }

    challengeList.innerHTML = challenges.map(challenge => `
        <article class="challenge-card">
            <div>
                <span class="challenge-status">
                    ${escapeHTML(challenge.status || "published")}
                </span>
                <h3>${escapeHTML(challenge.title)}</h3>
                <p>${escapeHTML(challenge.description)}</p>
                <small>
                    Objective: ${escapeHTML(challenge.objective)}
                </small>
            </div>
        </article>
    `).join("");
}

async function loadSubmissions() {
    if (!challenges.length) {
        submissions = [];
        renderSubmissions();
        updateStats();
        return;
    }

    const challengeIds = challenges.map(challenge => challenge.id);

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
        .in("challenge_id", challengeIds)
        .order("submitted_at", { ascending: false });

    if (error) {
        console.error("Submission loading error:", error);
        showMessage("Unable to load learner submissions.");
        return;
    }

    submissions = data || [];

    const learnerIds = [
        ...new Set(submissions.map(item => item.learner_id))
    ];

    let learners = [];

    if (learnerIds.length) {
        const { data: learnerData, error: learnerError } = await supabase
            .from("profiles")
            .select("id, full_name")
            .in("id", learnerIds);

        if (learnerError) {
            console.error("Learner loading error:", learnerError);
        } else {
            learners = learnerData || [];
        }
    }

    submissions = submissions.map(submission => ({
        ...submission,
        learner_name:
            learners.find(learner => learner.id === submission.learner_id)
                ?.full_name || "Learner",
        challenge_title:
            challenges.find(challenge =>
                challenge.id === submission.challenge_id
            )?.title || "Challenge"
    }));

    renderSubmissions();
    updateStats();
}

function renderSubmissions() {
    if (!submissions.length) {
        submissionList.innerHTML =
            '<tr><td colspan="4">No learner submissions yet.</td></tr>';
        return;
    }

    submissionList.innerHTML = submissions.map(submission => `
        <tr>
            <td>${escapeHTML(submission.challenge_title)}</td>
            <td>${escapeHTML(submission.learner_name)}</td>
            <td>${formatDate(submission.submitted_at)}</td>
            <td>
                <button
                    type="button"
                    class="view-answer-button"
                    data-submission-id="${escapeHTML(submission.id)}">
                    View Answers
                </button>
            </td>
        </tr>
    `).join("");
}

function updateStats() {
    document.getElementById("total-challenges").textContent =
        challenges.length;

    const published = challenges.filter(
        challenge => challenge.status === "published"
    ).length;

    document.getElementById("published-challenges").textContent =
        published;

    document.getElementById("active-challenges").textContent =
        published;

    document.getElementById("total-submissions").textContent =
        submissions.length;
}

function openSubmission(submissionId) {
    const submission = submissions.find(
        item => String(item.id) === String(submissionId)
    );

    if (!submission) return;

    selectedSubmission = submission;

    document.getElementById("modal-challenge-title").textContent =
        submission.challenge_title;

    document.getElementById("modal-learner-name").textContent =
        `Learner: ${submission.learner_name}`;

    document.getElementById("answer-one-display").textContent =
        submission.answer_one || "No answer provided.";

    document.getElementById("answer-two-display").textContent =
        submission.answer_two || "No answer provided.";

    document.getElementById("answer-three-display").textContent =
        submission.answer_three || "No answer provided.";

    document.getElementById("coach-feedback").value =
        submission.coach_feedback || "";

    document.getElementById("thinking-score").value =
        submission.thinking_score || "";

    document.getElementById("feedback-status").textContent = "";

    answerModal.hidden = false;
}

function closeSubmission() {
    answerModal.hidden = true;
    selectedSubmission = null;
}

async function saveFeedback(event) {
    event.preventDefault();

    if (!selectedSubmission) {
        return;
    }

    const feedback = document
        .getElementById("coach-feedback")
        .value.trim();

    const score = Number(
        document.getElementById("thinking-score").value
    );

    const status = document.getElementById("feedback-status");
    const saveButton = document.getElementById("save-feedback-button");

    if (!feedback) {
        status.textContent = "Please enter feedback.";
        return;
    }

    if (!score || score < 1 || score > 5) {
        status.textContent = "Please select a thinking score from 1 to 5.";
        return;
    }

    saveButton.disabled = true;
    saveButton.textContent = "Saving...";

    const { error } = await supabase
        .from("submissions")
        .update({
            coach_feedback: feedback,
            thinking_score: score
        })
        .eq("id", selectedSubmission.id);

    saveButton.disabled = false;
    saveButton.textContent = "Save feedback and score";

    if (error) {
        console.error("Feedback saving error:", error);
        status.textContent = "Could not save. Please try again.";
        return;
    }

    selectedSubmission.coach_feedback = feedback;
    selectedSubmission.thinking_score = score;

    const index = submissions.findIndex(
        item => item.id === selectedSubmission.id
    );

    if (index !== -1) {
        submissions[index].coach_feedback = feedback;
        submissions[index].thinking_score = score;
    }

    status.textContent = "Feedback and thinking score saved successfully!";
    renderSubmissions();
}

async function createChallenge(event) {
    event.preventDefault();

    const button = document.getElementById("create-button");

    const challenge = {
        coach_id: currentUser.id,
        title: document.getElementById("challenge-title").value.trim(),
        description: document.getElementById("challenge-description").value.trim(),
        objective: document.getElementById("challenge-objective").value.trim(),
        question_one: document.getElementById("question-one").value.trim(),
        question_two: document.getElementById("question-two").value.trim(),
        question_three: document.getElementById("question-three").value.trim(),
        status: "published"
    };

    button.disabled = true;
    button.textContent = "Publishing...";

    const { error } = await supabase
        .from("challenges")
        .insert([challenge]);

    button.disabled = false;
    button.textContent = "Publish challenge →";

    if (error) {
        console.error("Challenge creation error:", error);
        showMessage("Unable to create challenge. Please try again.");
        return;
    }

    challengeForm.reset();

    showMessage("Challenge published successfully!", "success");

    await loadChallenges();
    await loadSubmissions();
}

async function refreshDashboard() {
    await loadChallenges();
    await loadSubmissions();
}

function attachEvents() {
    challengeForm.addEventListener("submit", createChallenge);

    feedbackForm.addEventListener("submit", saveFeedback);

    submissionList.addEventListener("click", event => {
        const button = event.target.closest("[data-submission-id]");

        if (!button) return;

        openSubmission(button.dataset.submissionId);
    });

    document
        .getElementById("close-answer-modal")
        .addEventListener("click", closeSubmission);

    answerModal.addEventListener("click", event => {
        if (event.target === answerModal) {
            closeSubmission();
        }
    });

    document
        .getElementById("refresh-button")
        .addEventListener("click", refreshDashboard);

    document
        .getElementById("logout-button")
        .addEventListener("click", logout);
}

async function init() {
    try {
        const allowed = await checkCoach();

        if (!allowed) return;

        attachEvents();

        await loadChallenges();
        await loadSubmissions();
    } catch (error) {
        console.error("Dashboard initialization error:", error);
        showMessage("Something went wrong while loading the dashboard.");
    }
}

init();
