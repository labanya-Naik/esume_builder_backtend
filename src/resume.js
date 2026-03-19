function sanitizeList(list = []) {
  return list.filter(Boolean).map((item) => String(item).trim()).filter(Boolean);
}

export function titleCase(value = "") {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

export function computeAnalytics(data) {
  const sections = [
    data.personal?.fullName,
    data.personal?.headline,
    data.personal?.email,
    data.personal?.phone,
    data.personal?.location,
    data.summary,
    ...(data.skills || []),
    ...(data.experience || []).flatMap((item) => [item.company, item.role, ...(item.highlights || [])]),
    ...(data.education || []).flatMap((item) => [item.institution, item.degree, item.details]),
    ...(data.projects || []).flatMap((item) => [item.name, item.link, item.description]),
    ...(data.certifications || [])
  ]
    .filter(Boolean)
    .join("\n");

  const words = sections.trim() ? sections.trim().split(/\s+/).length : 0;
  const cleanedSkills = sanitizeList(data.skills).map((skill) => skill.toLowerCase());
  const duplicateSkills = [...new Set(cleanedSkills.filter((skill, index) => cleanedSkills.indexOf(skill) !== index))];

  return {
    words,
    characters: sections.length,
    lettersIncludingSpaces: sections.length,
    paragraphs: sections.split(/\n+/).map((item) => item.trim()).filter(Boolean).length,
    estimatedReadingTime: Math.max(1, Math.ceil(words / 200)),
    recommendedMin: 300,
    recommendedMax: 700,
    tooLong: words > 700,
    duplicateSkills,
    capitalizationSuggestion: titleCase(data.personal?.headline || "")
  };
}

export function validateResume(data) {
  const errors = [];

  if (!data.personal?.fullName?.trim()) errors.push("Full name is required.");
  if (!data.personal?.email?.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) errors.push("A valid email is required.");
  if (!data.personal?.phone?.match(/^\+?[0-9\s-]{8,15}$/)) errors.push("A valid phone number is required.");
  if (!data.personal?.dob?.trim()) errors.push("Date of birth is required.");
  if (!data.summary?.trim()) errors.push("Professional summary is required.");

  const analytics = computeAnalytics(data);
  if (analytics.words > 1200) errors.push("Resume content is too large.");

  return { errors, analytics };
}

export function createInitialResumePayload() {
  return {
    personal: {
      fullName: "",
      headline: "",
      email: "",
      phone: "",
      location: "",
      dob: "",
      profilePicture: ""
    },
    summary: "",
    skills: [""],
    experience: [
      {
        company: "",
        role: "",
        startDate: "",
        endDate: "",
        highlights: [""]
      }
    ],
    education: [
      {
        institution: "",
        degree: "",
        startDate: "",
        endDate: "",
        details: ""
      }
    ],
    projects: [
      {
        name: "",
        link: "",
        description: ""
      }
    ],
    certifications: [""]
  };
}


