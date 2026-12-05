from mcp.server.mcpserver import MCPServer
from github_client import get_pr_diff, get_pr_info, list_pr_files
from reviewer import review_diff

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

@mcp.tool()
def review_pr(owner: str, repo: str, pr_number: int) -> dict:
    """Fetch a GitHub pull request diff and review it with Claude. Returns a summary and a list of issues."""
    diff = get_pr_diff(owner, repo, pr_number)
    return review_diff(diff)

if __name__ == "__main__":
    mcp.run()