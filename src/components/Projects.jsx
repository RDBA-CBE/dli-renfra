"use client"

import { useState } from "react"
import InteractiveProjectsMap from "@/components/InteractiveProjectsMap";

// Static New WTG Installation projects for the grid cards
const NEW_WTG_PROJECTS = [
  {
    data_uniq_id: "wtg-trichy",
    title: "New WTG installation - Trichy",
    location: "Trichy, Tamil Nadu",
    status: "completed",
    // capacity: "56.1 MW",
    description: "",
    image_path: "/images/patented-1.jpg",
    image_name: "Trichy wind turbine installation",
  },
  {
    data_uniq_id: "wtg-karur",
    title: "New WTG installation - Karur",
    location: "Karur, Tamil Nadu",
    status: "ongoing",
    // capacity: "49.5 MW",
    description: "",
    image_path:  "/images/patented-2.jpg",
    image_name: "Karur wind turbine installation",
  },
  {
    data_uniq_id: "wtg-navaladi",
    title: "New WTG installation - Navaladi",
    location: "Navaladi, Tamil Nadu",
    status: "ongoing",
    // capacity: "52.8 MW",
    description: "",
    image_path:  "/images/ph-3.jpg",
    image_name: "Navaladi wind turbine installation",
  },
];

const STATUS_TABS = [
  { id: "completed", label: "Completed" },
  { id: "ongoing", label: "Ongoing" },
];

export default function ProjectsSection() {
  const [statusTab, setStatusTab] = useState("completed");

  const visibleProjects = NEW_WTG_PROJECTS.filter((project) => project.status === statusTab);

  const renderCard = (project) => {
    const isCompleted = project.status === "completed";

    return (
      <div
        key={project.data_uniq_id}
        className="overflow-hidden rounded-lg bg-card"
      >
        {/* Image */}
        <div className="relative h-48 w-full overflow-hidden bg-muted md:h-64 rounded-lg">
          <img
            src={project.image_path}
            alt={project.image_name}
            className="h-full w-full object-cover transition-transform duration-300 hover:scale-105 rounded-lg"
          />
        </div>

        {/* Content */}
        <div className="py-2 px-0">
          {/* Title and Status */}
          <div className="mb-3 flex items-center justify-between gap-3 mt-4">
            <h3 className="text-md sm:text-smdm md:text-lg lg:text-xl font-semibold text-[#293E52] md:text-xl">
              {project.title}
            </h3>
            <div
              className={`inline-block rounded-full p-[1.5px] ${
                isCompleted
                  ? "bg-gradient-to-r from-[#3AB257] to-[#329ACD]"
                  : "bg-gradient-to-r from-[#293E52] to-[#293E52]"
              }`}
            >
              <span className="block whitespace-nowrap rounded-full bg-white px-3 py-1 text-xs font-medium text-[#293E52]">
                {isCompleted ? "Completed" : "Ongoing"}
              </span>
            </div>
          </div>

          {/* Location */}
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-[#3CA948]">
            <img
              src="/images/con-loc.png"
              alt="Location"
              className="h-4 w-4"
            />
            <span>{project.location}</span>
          </div>

          {/* Capacity */}
          {project?.capacity && (
            <p className="mb-2 text-sm font-bold text-[#15803D] md:text-base">
              Capacity: {project.capacity}
            </p>
          )}

          {/* Description */}
          {project.description && (
            <p
              className="line-clamp-2 text-sm sm:text-sm md:text-base lg:text-base text-[#293E52] md:text-base"
              dangerouslySetInnerHTML={{ __html: project.description }}
            />
          )}
        </div>
      </div>
    );
  };

  return (
    <section className="w-full px-4 py-12 md:px-6 lg:px-8">
      <div className="mx-auto max-w-[1400px]">
        {/* Heading Section */}
        <div className="mb-12 text-center">
          <p className="text-sm text-[#293E52] md:text-base max-w-3xl mx-auto">
            DLI delivers large-scale solar, wind, and storage projects
            across India, powering a cleaner, sustainable future.{" "}
          </p>
        </div>

        {/* Ongoing / Completed tabs */}
        <div className="mb-8 flex flex-wrap justify-center gap-2 md:gap-4" role="tablist" aria-label="Project status">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={statusTab === tab.id}
              onClick={() => setStatusTab(tab.id)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-all duration-200 md:px-6 md:py-2.5 ${
                statusTab === tab.id
                   ? "bg-gradient-to-r from-[#3AB257] to-[#329ACD] text-white shadow-md"
            : "bg-background text-[#293E52]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Grid Cards Section */}
        {visibleProjects.length === 0 ? (
          <p className="py-12 text-center font-semibold text-[#293E52]">
            No Data Found
          </p>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-2">
            {visibleProjects.map((project) => renderCard(project))}
          </div>
        )}
        <InteractiveProjectsMap
          status={statusTab}
          isNewWtg
        />
      </div>
    </section>
  );
}
