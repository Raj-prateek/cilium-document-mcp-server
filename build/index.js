#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ErrorCode, ListResourcesRequestSchema, ListToolsRequestSchema, McpError, ReadResourceRequestSchema, } from "@modelcontextprotocol/sdk/types.js";
import axios from "axios";
import * as cheerio from "cheerio";
class CiliumMCPServer {
    server;
    baseUrl = "https://docs.cilium.io/en/v1.17/";
    constructor() {
        this.server = new Server({
            name: "cilium-docs-server",
            version: "0.1.0",
        }, {
            capabilities: {
                resources: {},
                tools: {},
            },
        });
        this.setupHandlers();
    }
    setupHandlers() {
        this.server.setRequestHandler(ListResourcesRequestSchema, async () => {
            return {
                resources: [
                    {
                        uri: "cilium://docs/overview",
                        mimeType: "text/plain",
                        name: "Cilium Overview",
                        description: "Overview of Cilium networking and security",
                    },
                    {
                        uri: "cilium://docs/installation",
                        mimeType: "text/plain",
                        name: "Installation Guide",
                        description: "Cilium installation instructions",
                    },
                    {
                        uri: "cilium://docs/networking",
                        mimeType: "text/plain",
                        name: "Networking Concepts",
                        description: "Cilium networking concepts and configuration",
                    },
                    {
                        uri: "cilium://docs/security",
                        mimeType: "text/plain",
                        name: "Security Policies",
                        description: "Cilium security policies and network policies",
                    },
                    {
                        uri: "cilium://docs/observability",
                        mimeType: "text/plain",
                        name: "Observability",
                        description: "Cilium observability and monitoring features",
                    },
                ],
            };
        });
        this.server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
            const { uri } = request.params;
            if (!uri.startsWith("cilium://")) {
                throw new McpError(ErrorCode.InvalidRequest, `Unsupported URI: ${uri}`);
            }
            const path = uri.replace("cilium://docs/", "");
            const content = await this.fetchDocumentationContent(path);
            return {
                contents: [
                    {
                        uri,
                        mimeType: "text/plain",
                        text: content,
                    },
                ],
            };
        });
        this.server.setRequestHandler(ListToolsRequestSchema, async () => {
            return {
                tools: [
                    {
                        name: "search_cilium_docs",
                        description: "Search Cilium documentation for specific topics",
                        inputSchema: {
                            type: "object",
                            properties: {
                                query: {
                                    type: "string",
                                    description: "Search query for Cilium documentation",
                                },
                                section: {
                                    type: "string",
                                    enum: ["all", "installation", "networking", "security", "observability", "troubleshooting"],
                                    description: "Specific section to search in",
                                    default: "all",
                                },
                            },
                            required: ["query"],
                        },
                    },
                    {
                        name: "get_cilium_examples",
                        description: "Get configuration examples for specific Cilium features",
                        inputSchema: {
                            type: "object",
                            properties: {
                                feature: {
                                    type: "string",
                                    enum: ["network-policy", "ingress", "service-mesh", "cluster-mesh", "bgp"],
                                    description: "Cilium feature to get examples for",
                                },
                            },
                            required: ["feature"],
                        },
                    },
                    {
                        name: "get_cilium_troubleshooting",
                        description: "Get troubleshooting information for Cilium issues",
                        inputSchema: {
                            type: "object",
                            properties: {
                                issue: {
                                    type: "string",
                                    description: "Description of the issue you're experiencing",
                                },
                            },
                            required: ["issue"],
                        },
                    },
                ],
            };
        });
        this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
            const { name, arguments: args } = request.params;
            switch (name) {
                case "search_cilium_docs": {
                    if (!args || typeof args !== "object" || typeof args.query !== "string") {
                        throw new McpError(ErrorCode.InvalidRequest, "Missing or invalid arguments for search_cilium_docs");
                    }
                    const { query, section } = args;
                    return await this.searchDocs(query, typeof section === "string" ? section : "all");
                }
                case "get_cilium_examples": {
                    if (!args || typeof args !== "object" || typeof args.feature !== "string") {
                        throw new McpError(ErrorCode.InvalidRequest, "Missing or invalid arguments for get_cilium_examples");
                    }
                    const { feature } = args;
                    return await this.getExamples(feature);
                }
                case "get_cilium_troubleshooting": {
                    if (!args || typeof args !== "object" || typeof args.issue !== "string") {
                        throw new McpError(ErrorCode.InvalidRequest, "Missing or invalid arguments for get_cilium_troubleshooting");
                    }
                    const { issue } = args;
                    return await this.getTroubleshooting(issue);
                }
                default:
                    throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
            }
        });
    }
    async fetchDocumentationContent(path) {
        try {
            const url = this.getDocUrl(path);
            const response = await axios.get(url);
            const $ = cheerio.load(response.data);
            // Extract main content, removing navigation and sidebar elements
            $('nav, .sidebar, .toctree-wrapper, .headerlink').remove();
            const content = $('.document .body, main, .content').text() || $('body').text();
            return content.trim();
        }
        catch (error) {
            let errorMessage = "Unknown error";
            if (error && typeof error === "object" && "message" in error) {
                errorMessage = error.message;
            }
            throw new McpError(ErrorCode.InternalError, `Failed to fetch documentation: ${errorMessage}`);
        }
    }
    getDocUrl(path) {
        const urlMap = {
            overview: "overview/intro/",
            installation: "installation/k8s-install-default/",
            networking: "network/concepts/",
            security: "security/policy/",
            observability: "observability/",
        };
        return `${this.baseUrl}${urlMap[path] || path}`;
    }
    async searchDocs(query, section) {
        try {
            // In a real implementation, you'd want to implement proper search
            // For now, we'll fetch relevant pages based on the query
            const searchResults = await this.performSearch(query, section);
            return {
                content: [
                    {
                        type: "text",
                        text: `Search results for "${query}" in ${section}:\n\n${searchResults}`,
                    },
                ],
            };
        }
        catch (error) {
            let errorMessage = "Unknown error";
            if (error && typeof error === "object" && "message" in error) {
                errorMessage = error.message;
            }
            throw new McpError(ErrorCode.InternalError, `Search failed: ${errorMessage}`);
        }
    }
    async getExamples(feature) {
        const examples = {
            "network-policy": `
# Example Cilium Network Policy
apiVersion: "cilium.io/v2"
kind: CiliumNetworkPolicy
metadata:
  name: "l3-rule"
spec:
  endpointSelector:
    matchLabels:
      role: backend
  ingress:
  - fromEndpoints:
    - matchLabels:
        role: frontend
    toPorts:
    - ports:
      - port: "80"
        protocol: TCP
      `,
            "ingress": `
# Example Cilium Ingress
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: basic-ingress
  annotations:
    ingress.cilium.io/loadbalancer-mode: shared
spec:
  ingressClassName: cilium
  rules:
  - http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: my-service
            port:
              number: 80
      `,
            "service-mesh": `
# Example Cilium Service Mesh Configuration
apiVersion: cilium.io/v2
kind: CiliumEnvoyConfig
metadata:
  name: envoy-prometheus-metrics-listener
spec:
  services:
  - name: my-service
    namespace: default
  resources:
  - "@type": type.googleapis.com/envoy.config.listener.v3.Listener
    name: envoy-prometheus-metrics-listener
    address:
      socket_address:
        address: 0.0.0.0
        port_value: 9964
      `,
        };
        return {
            content: [
                {
                    type: "text",
                    text: examples[feature] || `No examples available for feature: ${feature}`,
                },
            ],
        };
    }
    async getTroubleshooting(issue) {
        // This would typically search through troubleshooting docs
        const troubleshootingSteps = `
Troubleshooting steps for: ${issue}

1. Check Cilium agent status:
   kubectl -n kube-system get pods -l k8s-app=cilium

2. Check Cilium logs:
   kubectl -n kube-system logs -l k8s-app=cilium --tail=100

3. Run Cilium connectivity test:
   cilium connectivity test

4. Check Cilium status:
   kubectl -n kube-system exec ds/cilium -- cilium status

5. Verify network policies:
   kubectl get cnp,ccnp -A

For more specific troubleshooting, check the Cilium documentation at:
https://docs.cilium.io/en/v1.17/troubleshooting/
    `;
        return {
            content: [
                {
                    type: "text",
                    text: troubleshootingSteps,
                },
            ],
        };
    }
    async performSearch(query, section) {
        // Simplified search implementation
        // In a real implementation, you'd want to index the documentation
        const searchTerms = query.toLowerCase().split(' ');
        let results = `Found documentation sections related to: ${searchTerms.join(', ')}\n\n`;
        if (searchTerms.some(term => ['install', 'installation', 'setup'].includes(term))) {
            results += "- Installation Guide: https://docs.cilium.io/en/v1.17/installation/\n";
        }
        if (searchTerms.some(term => ['network', 'networking', 'policy'].includes(term))) {
            results += "- Network Policies: https://docs.cilium.io/en/v1.17/security/policy/\n";
        }
        if (searchTerms.some(term => ['security', 'policy', 'ingress', 'egress'].includes(term))) {
            results += "- Security Concepts: https://docs.cilium.io/en/v1.17/security/\n";
        }
        return results;
    }
    async run() {
        const transport = new StdioServerTransport();
        await this.server.connect(transport);
        console.error("Cilium MCP server running on stdio");
    }
}
const server = new CiliumMCPServer();
server.run().catch(console.error);
