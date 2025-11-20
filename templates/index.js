/**
 * FORGE Template Registry
 * Quick-start templates for common application patterns
 */

const templates = {
  'saas-starter': require('./saas-starter.json'),
  'enterprise-api': require('./enterprise-api.json'),
  'mobile-backend': require('./mobile-backend.json'),
  'microservices': require('./microservices.json'),
  'realtime-collab': require('./realtime-collab.json')
};

function listTemplates() {
  return Object.values(templates);
}

function getTemplate(name) {
  return templates[name];
}

function searchTemplates(query) {
  const lowercaseQuery = query.toLowerCase();
  return Object.values(templates).filter(template =>
    template.name.toLowerCase().includes(lowercaseQuery) ||
    template.description.toLowerCase().includes(lowercaseQuery) ||
    template.category.toLowerCase().includes(lowercaseQuery) ||
    template.features.some(feature => feature.toLowerCase().includes(lowercaseQuery))
  );
}

function getTemplatesByCategory(category) {
  return Object.values(templates).filter(template =>
    template.category === category
  );
}

function getTemplatesByDifficulty(difficulty) {
  return Object.values(templates).filter(template =>
    template.difficulty === difficulty
  );
}

function getQuickBuildTemplates(maxBuildTime = 30) {
  return Object.values(templates).filter(template =>
    parseInt(template.buildTime) <= maxBuildTime
  );
}

function getTemplateStats() {
  const categories = [...new Set(Object.values(templates).map(t => t.category))];
  const difficulties = [...new Set(Object.values(templates).map(t => t.difficulty))];
  const avgBuildTime = Object.values(templates)
    .reduce((sum, t) => sum + parseInt(t.buildTime), 0) / Object.keys(templates).length;

  return {
    total: Object.keys(templates).length,
    categories,
    difficulties,
    avgBuildTime: Math.round(avgBuildTime),
    fastestBuild: Math.min(...Object.values(templates).map(t => parseInt(t.buildTime))),
    mostComplex: Object.values(templates).find(t => t.difficulty === 'expert')?.name
  };
}

module.exports = {
  templates,
  listTemplates,
  getTemplate,
  searchTemplates,
  getTemplatesByCategory,
  getTemplatesByDifficulty,
  getQuickBuildTemplates,
  getTemplateStats
};