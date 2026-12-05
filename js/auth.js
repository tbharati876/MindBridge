
import { supabase } from "./config.js";

const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const messageBox = document.getElementById("auth-message");

function showMessage(message, type = "error") {
    if (!messageBox) {
        alert(message);
        return;
    }

    messageBox.textContent = message;
    messageBox.className = `auth-message ${type}`;
}

function setLoading(button, loading, originalText) {
    if (!button) return;

    button.disabled = loading;
    button.textContent = loading ? "Please wait..." : originalText;
}

function getErrorMessage(error) {
    return error?.message || "Something went wrong. Please try again.";
}

// Get user profile and redirect according to role
async function redirectByRole(user) {
    const { data: profile, error } = await supabase
        .from("profiles")
        .select("full_name, role")
        .eq("id", user.id)
        .single();

    if (error || !profile) {
        showMessage(
            "Your account exists, but your profile could not be loaded. Check your profiles table and its RLS policies."
        );
        console.error("Profile error:", error);
        return;
    }

    if (profile.role === "coach") {
        window.location.replace("coach.html");
    } else if (profile.role === "learner") {
        window.location.replace("learner.html");
    } else {
        showMessage("Invalid account role. Please contact support.");
    }
}

// Check whether an existing session should be redirected
async function checkExistingSession() {
    const { data: { session } } = await supabase.auth.getSession();

    if (session?.user) {
        await redirectByRole(session.user);
    }
}

// REGISTRATION
if (registerForm) {
    const roleInput = document.getElementById("role");

    const params = new URLSearchParams(window.location.search);
    const requestedRole = params.get("role");

    if (
        roleInput &&
        ["coach", "learner"].includes(requestedRole)
    ) {
        roleInput.value = requestedRole;
    }

    registerForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const name = document.getElementById("full-name")?.value.trim();
        const email = document.getElementById("email")?.value.trim();
        const password = document.getElementById("password")?.value;
        const role = roleInput?.value;

        const button = document.getElementById("register-button");
        const originalText = "Create my account →";

        if (!name || name.length < 2) {
            showMessage("Please enter your full name.");
            return;
        }

        if (!email) {
            showMessage("Please enter your email address.");
            return;
        }

        if (!password || password.length < 8) {
            showMessage("Password must contain at least 8 characters.");
            return;
        }

        if (!["coach", "learner"].includes(role)) {
            showMessage("Please select Coach or Learner.");
            return;
        }

        setLoading(button, true, originalText);
        showMessage("");

        try {
            const { data, error } = await supabase.auth.signUp({
                email,
                password,
                options: {
                    data: {
                        full_name: name,
                        role: role
                    }
                }
            });

            if (error) throw error;

            if (data.session && data.user) {
                showMessage(
                    "Registration successful! Opening your dashboard...",
                    "success"
                );

                await redirectByRole(data.user);

            } else {
                showMessage(
                    "Account created! Please check your email and confirm your account. Then return here and log in.",
                    "success"
                );
            }

        } catch (error) {
            console.error("Registration error:", error);
            showMessage(getErrorMessage(error));

        } finally {
            setLoading(button, false, originalText);
        }
    });
}

// LOGIN
if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const email = document.getElementById("email")?.value.trim();
        const password = document.getElementById("password")?.value;

        const button = document.getElementById("login-button");
        const originalText = "Log in to MindBridge →";

        if (!email || !password) {
            showMessage("Please enter your email and password.");
            return;
        }

        setLoading(button, true, originalText);
        showMessage("");

        try {
            const { data, error } =
                await supabase.auth.signInWithPassword({
                    email,
                    password
                });

            if (error) throw error;

            showMessage(
                "Login successful! Opening your dashboard...",
                "success"
            );

            await redirectByRole(data.user);

        } catch (error) {
            console.error("Login error:", error);
            showMessage(getErrorMessage(error));

        } finally {
            setLoading(button, false, originalText);
        }
    });
}

// LOGOUT
export async function logout() {
    const { error } = await supabase.auth.signOut();

    if (error) throw error;

    window.location.replace("login.html");
}

// Redirect users who already have an active session
if (loginForm || registerForm) {
    checkExistingSession();
}
