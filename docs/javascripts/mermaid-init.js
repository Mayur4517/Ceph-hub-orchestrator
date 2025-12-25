// Initialize Mermaid with custom config
document.addEventListener('DOMContentLoaded', function () {
    mermaid.initialize({
        startOnLoad: true,
        theme: 'dark',
        themeVariables: {
            primaryColor: '#5e35b1',
            primaryTextColor: '#fff',
            primaryBorderColor: '#7e57c2',
            lineColor: '#00e5ff',
            secondaryColor: '#4527a0',
            tertiaryColor: '#1a1c29'
        },
        flowchart: {
            curve: 'basis',
            padding: 20
        },
        fontFamily: 'Roboto, sans-serif'
    });
});
