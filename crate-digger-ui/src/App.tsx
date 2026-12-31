import "./App.css";
import { DiscogsChat } from "./components/DiscogsChat";
import { DiscogsSearch } from "./components/DiscogsSearch";

function App() {
    return (
        <div className="flex flex-col items-start p-6">
            <DiscogsSearch />
            <hr className="w-full text-gray-200" />
            <DiscogsChat />
        </div>
    );
}

export default App;
