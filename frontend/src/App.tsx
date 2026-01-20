import { useAuth0 } from "@auth0/auth0-react";
import ChatComponent from "./ChatComponent";

const ROLE_NAMESPACE =
  import.meta.env.VITE_AUTH0_ROLE_NAMESPACE ||
  "https://stateful-agent.com/roles";

function App() {
  const {
    isAuthenticated,
    isLoading,
    user,
    loginWithRedirect,
    logout,
    getAccessTokenSilently,
  } = useAuth0();

  if (isLoading) {
    return <div>Loading authentication...</div>;
  }

  const roles: string[] =
    (user && (user[`${ROLE_NAMESPACE}/roles`] as string[])) || [];

  const isAdmin = roles.includes("admin");

  return (
    <div>
      {/* HEADER */}
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          padding: "12px 24px",
          background: "#f3f7fa",
          borderBottom: "1px solid #ddd",
        }}
      >
        <h2>Trip & Travel Planner</h2>

        {!isAuthenticated ? (
          <button onClick={() => loginWithRedirect()}>Log In</button>
        ) : (
          <div>
            <span style={{ marginRight: 12 }}>{user?.email}</span>
            <button
              onClick={() =>
                logout({ logoutParams: { returnTo: window.location.origin } })
              }
            >
              Log Out
            </button>
          </div>
        )}
      </header>

      {/* MAIN */}
      <main style={{ marginTop: 40 }}>
        {!isAuthenticated && (
          <p style={{ textAlign: "center" }}>
            Please log in to access the Trip Planner.
          </p>
        )}

        {isAuthenticated && isAdmin && (
          <div style={{ textAlign: "center" }}>
            <h3>Welcome Admin 👑</h3>
            <p>Admins are not allowed to use the chat endpoint.</p>
          </div>
        )}

        {isAuthenticated && !isAdmin && (
          <ChatComponent
            getAccessTokenSilently={getAccessTokenSilently}
          />
        )}
      </main>
    </div>
  );
}

export default App;
