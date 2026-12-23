module.exports = function (eleventyConfig) {
  // Static assets passthrough
  eleventyConfig.addPassthroughCopy("src/assets/images");
  eleventyConfig.addPassthroughCopy("src/assets/js");
  eleventyConfig.addPassthroughCopy({ "src/assets/favicon.svg": "favicon.svg" });
  eleventyConfig.addPassthroughCopy({ "src/assets/robots.txt": "robots.txt" });

  // Watch CSS for dev (processed separately via passthrough for simplicity)
  eleventyConfig.addPassthroughCopy("src/assets/css");
  eleventyConfig.addWatchTarget("src/assets/css/");

  // Date filter for PT-BR display
  eleventyConfig.addFilter("datePtBr", (value) => {
    if (!value) return "";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return value;
    return d.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  });

  // ISO date (for datetime attribute / sitemap-like meta)
  eleventyConfig.addFilter("dateIso", (value) => {
    if (!value) return "";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return d.toISOString().split("T")[0];
  });

  // Limit filter
  eleventyConfig.addFilter("limit", (arr, n) => (Array.isArray(arr) ? arr.slice(0, n) : []));

  // Current year
  eleventyConfig.addShortcode("year", () => `${new Date().getFullYear()}`);

  return {
    dir: {
      input: "src",
      includes: "_includes",
      data: "_data",
      output: "_site",
    },
    templateFormats: ["njk", "md", "html"],
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk",
  };
};
