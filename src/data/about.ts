import { homepageConfig } from "@/data/homepage";
import type { AboutContent } from "@/types/about";

export const aboutContent: AboutContent = {
  bannerDescription: "Meet Reenusri and explore her makeup services and training.",
  metaDescription: "Get to know Reenusri, a makeup artist and tutor. Explore bridal and occasion makeup, discover course options, and find booking information.",
  artist: {
    name: homepageConfig.about.name,
    professionalTitle: "Makeup Artist & Tutor",
    biography: "Reenusri is a makeup artist and tutor.",
    introduction: "Here you can explore makeup for your next occasion or find a training option to suit where you are in your learning.",
    biographyApproved: false,
    portrait: homepageConfig.about.photo,
    portraitApproved: false,
  },
  journey: [],
  purpose: [
    { kind: "vision", icon: "eye", text: "Help people feel comfortable in their makeup and confident in the choices they make about their look.", approved: false },
    { kind: "mission", icon: "target", text: "Make makeup artistry approachable through clear guidance and opportunities to learn.", approved: false },
  ],
  expertise: [
    { id: "bridal", title: "Bridal Makeup", icon: "brush", approved: false },
    { id: "engagement", title: "Engagement Makeup", icon: "heart", approved: false },
    { id: "reception", title: "Reception Makeup", icon: "sparkles", approved: false },
    { id: "party", title: "Party Makeup", icon: "camera", approved: false },
    { id: "hair", title: "Hairstyling", icon: "scissors", approved: false },
    { id: "saree", title: "Saree Draping", icon: "layers", approved: false },
    { id: "training", title: "Makeup Training", icon: "training", approved: false },
  ],
  credentials: [],
  tutor: {
    introduction: "Explore training for doing your own makeup or developing your skills as a makeup artist. Course options are listed below as they become available.",
    photo: { ...homepageConfig.trainingPhoto, caption: "Illustrative makeup tools" },
  },
  gallery: [],
  booking: {
    headline: "Book makeup or explore training",
    description: "Find booking information for your occasion, or browse makeup courses.",
  },
};
