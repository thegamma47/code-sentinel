from mcp.server.mcpserver import MCPServer
from github_client import get_pr_diff, get_pr_info, list_pr_files

mcp = MCPServer("codesentinel")


@mcp.tool()
def ping(name: str) -> str:
    """Greet someone. Used to test that the server works."""
    return f"CodeSentinel is alive, {name}!"


@mcp.tool()
def fetch_pr_info(owner: str, repo: str, pr_number: int) -> dict:
    """Get title, author, state, and stats of a GitHub pull request."""
    return get_pr_info(owner, repo, pr_number)


@mcp.tool()
def fetch_pr_files(owner: str, repo: str, pr_number: int) -> list[dict]:
    """List all files changed in a GitHub pull request."""
    return list_pr_files(owner, repo, pr_number)


@mcp.tool()
def fetch_pr_diff(owner: str, repo: str, pr_number: int) -> str:
    """Get the full unified diff of a GitHub pull request."""
    return get_pr_diff(owner, repo, pr_number)


if __name__ == "__main__":
    mcp.run()