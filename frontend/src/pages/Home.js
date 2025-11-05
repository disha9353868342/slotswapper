import React from "react";

function Home() {
  const token = localStorage.getItem("token");

  return (
    <div style={{ textAlign: "center", marginTop: "50px" }}>
      <h1>Welcome to Slot Swapper</h1>
      {token ? (
        <p>You are logged in ✅</p>
      ) : (
        <p>Please login to continue.</p>
      )}
    </div>
  );
}

export default Home;
