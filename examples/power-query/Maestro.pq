let
    Company = "HubSpot",
    Network = "linkedin",
    Page = (Offset as number) as record =>
        Json.Document(Web.Contents("https://library.maestrogtm.com", [
            RelativePath = "api/v1/search",
            Query = [advertiser = Company, platform = Network, limit = "2", sort = "newest", offset = Number.ToText(Offset, "0", "en-US")]
        ])),
    First = Page(0),
    Rows = if First[next_offset] = null then First[items] else List.Combine({First[items], Page(First[next_offset])[items]}),
    Columns = {"platform", "id", "advertiser", "headline", "format", "url"},
    Report = Table.FromRecords(Rows, Columns, MissingField.UseNull),
    TextColumns = Table.TransformColumnTypes(Report, List.Transform(Columns, each {_, type text})),
    DirectLinks = Table.TransformColumns(TextColumns, {{"url", each
        if _ = null then null
        else if Text.StartsWith(_, "https://library.maestrogtm.com/ad/") then
            "https://maestrogtm.com/b2b-ad-library/ad/" & Text.AfterDelimiter(_, "/ad/")
        else if Text.StartsWith(_, "https://maestrogtm.com/b2b-ad-library/ad/") then _
        else error "Unexpected ad URL", type nullable text}}),
    Ads = Table.Distinct(DirectLinks, {"platform", "id"})
in
    Ads
