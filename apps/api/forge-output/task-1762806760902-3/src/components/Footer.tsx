import React from 'react';
import './Footer.css';

/**
 * Footer component - displays footer information and links
 * Includes social links and copyright information
 */
const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear();

  const socialLinks = [
    { name: 'GitHub', url: 'https://github.com', icon: '🐙' },
    { name: 'LinkedIn', url: 'https://linkedin.com', icon: '💼' },
    { name: 'Twitter', url: 'https://twitter.com', icon: '🐦' },
    { name: 'Email', url: 'mailto:hello@example.com', icon: '📧' }
  ];

  const footerLinks = [
    { section: 'Product', links: ['Features', 'Pricing', 'Documentation', 'API'] },
    { section: 'Company', links: ['About', 'Blog', 'Careers', 'Contact'] },
    { section: 'Resources', links: ['Help Center', 'Community', 'Tutorials', 'Examples'] },
    { section: 'Legal', links: ['Privacy', 'Terms', 'Security', 'Cookies'] }
  ];

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-content">
          <div className="footer-brand">
            <h3 className="footer-title">
              <span className="footer-icon">⚡</span>
              React TypeScript App
            </h3>
            <p className="footer-description">
              Built with modern React, TypeScript, and best practices for 
              production-ready applications.
            </p>
            <div className="footer-social">
              {socialLinks.map((social) => (
                <a
                  key={social.name}
                  href={social.url}
                  className="social-link"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Visit our ${social.name}`}
                >
                  <span className="social-icon">{social.icon}</span>
                </a>
              ))}
            </div>
          </div>

          <div className="footer-links">
            {footerLinks.map((section) => (
              <div key={section.section} className="footer-section">
                <h4 className="footer-section-title">{section.section}</h4>
                <ul className="footer-section-links">
                  {section.links.map((link) => (
                    <li key={link}>
                      <a href={`#${link.toLowerCase()}`} className="footer-link">
                        {link}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="footer-bottom">
          <div className="footer-bottom-content">
            <p className="footer-copyright">
              © {currentYear} React TypeScript App. All rights reserved.
            </p>
            <p className="footer-credits">
              Made with <span className="heart">❤️</span> using React & TypeScript
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;