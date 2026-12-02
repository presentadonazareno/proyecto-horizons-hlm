/// <reference path="../pb_data/types.d.ts" />
// Replaces the rules from 1769164585_set_rate_limits.js, which never took effect as intended:
// - "/api" only matches the exact path; a prefix rule needs the trailing slash.
// - "*:auth" for @guest let any signed-in user (e.g. a fresh sign-up) brute-force passwords.
// - Sign-up (record create on users) was unthrottled, and on some sites it sends a verification mail.
// PocketBase picks the first matching prefix rule in list order, so "/api/files/" must precede "/api/".
migrate((app) => {
    const settings = app.settings()

    const platformRules = [
        // Image-heavy pages load every file through this path, so it gets its own, looser bucket
        { label: "/api/files/", audience: "", duration: 5 * 60, maxRequests: 2000 },
        { label: "/api/", audience: "", duration: 5 * 60, maxRequests: 600 },
        { label: "*:auth", audience: "", duration: 5 * 60, maxRequests: 20 },
        { label: "users:create", audience: "", duration: 60 * 60, maxRequests: 20 },
        { label: "*:requestPasswordReset", audience: "", duration: 60 * 60, maxRequests: 5 },
        { label: "*:requestVerification", audience: "", duration: 60 * 60, maxRequests: 5 },
        { label: "*:requestEmailChange", audience: "", duration: 60 * 60, maxRequests: 3 },
        { label: "*:requestOTP", audience: "", duration: 60 * 60, maxRequests: 10 },
    ]

    const replacedLabels = [
        "/api",
        "POST /api/collections/users/request-password-reset",
        "POST /api/collections/users/request-verification",
        "POST /api/collections/users/request-email-change",
        "POST /api/collections/users/request-otp",
        ...platformRules.map((rule) => rule.label),
    ]

    // Keep any rules a site added itself; labels must stay unique
    const customRules = (settings.rateLimits.rules || [])
        .filter((rule) => !replacedLabels.includes(rule.label))
        .map((rule) => ({
            label: rule.label,
            audience: rule.audience,
            duration: rule.duration,
            maxRequests: rule.maxRequests,
        }))

    settings.rateLimits.enabled = true
    settings.rateLimits.rules = [...platformRules, ...customRules]

    app.save(settings)
})
